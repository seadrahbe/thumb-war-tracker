/**
 * End-to-end tests for the whole flow: choose a video, tune the settings,
 * submit a job, and wait for the CSV.
 *
 * Every backend call is stubbed with cy.intercept, so these tests are
 * deterministic and do not need the Java server running. The stubs return the
 * exact response shapes the real API returns -- a bare JSON array for the video
 * list, 202 + {jobId} for a submission, and the three status shapes -- so a
 * passing test means the frontend handles the real contract.
 */

const VIDEOS = ['testclip.mp4', 'salamander2.mov'];


/** Stubs the endpoints every page needs. */
function stubCommon() {
  cy.intercept('GET', '/api/videos', { statusCode: 200, body: VIDEOS }).as('videos');

  // The thumbnail must be real image bytes, because the page decodes it and
  // reads its pixels to binarize. Cypress infers binary encoding from the
  // extension here. (The "frame.jpg,binary" form belongs to cy.fixture(), not
  // cy.intercept() -- using it sends a corrupt body and the <img> fails.)
  cy.intercept('GET', '/thumbnail/*', {
    statusCode: 200,
    headers: { 'content-type': 'image/jpeg' },
    fixture: 'frame.jpg',
  }).as('thumbnail');
}

describe('All videos (/videos)', () => {
  beforeEach(stubCommon);

  it('lists the videos returned by GET /api/videos', () => {
    cy.visit('/videos');
    cy.wait('@videos');

    cy.get('[data-testid=video-card]').should('have.length', VIDEOS.length);
    cy.contains('testclip.mp4').should('be.visible');
  });

  it('redirects / to the upload page', () => {
    cy.visit('/');
    cy.location('pathname').should('eq', '/upload');
  });

  it('navigates to the preview page when a video is clicked', () => {
    cy.visit('/videos');
    cy.wait('@videos');

    cy.contains('testclip.mp4').click();
    cy.location('pathname').should('eq', '/preview/testclip.mp4');
    cy.wait('@thumbnail');
  });

  it('shows an error when the video list fails', () => {
    cy.intercept('GET', '/api/videos', {
      statusCode: 500,
      body: { error: 'Error reading video directory' },
    }).as('failed');

    cy.visit('/videos');
    cy.wait('@failed');
    // withStatus renders an MUI Alert for the error branch.
    cy.get('.MuiAlert-root').should('contain', 'Error reading video directory');
  });
});

/** Clicks the two hands, left player first, at points given as fractions of the frame. */
function markPlayers() {
  cy.get('[data-testid=mark-players]').click();
  cy.get('[data-testid=seed-surface]').then(($svg) => {
    const r = $svg[0].getBoundingClientRect();
    cy.wrap($svg).click(r.width * 0.3, r.height * 0.5);
  });
  cy.get('[data-testid=seed-surface]').then(($svg) => {
    const r = $svg[0].getBoundingClientRect();
    cy.wrap($svg).click(r.width * 0.75, r.height * 0.5);
  });
}

/**
 * Serves the real 3-second sample clip for the player. The ",null" suffix
 * makes Cypress send the fixture as raw bytes; without it, or with a byte
 * array as the body, the video arrives corrupted.
 */
function stubMedia() {
  cy.intercept('GET', '/api/media/testclip.mp4', {
    statusCode: 200,
    headers: { 'content-type': 'video/mp4' },
    fixture: 'testclip.mp4,null',
  }).as('media');
}

describe('Video page (/preview/:filename)', () => {
  beforeEach(() => {
    stubCommon();
    cy.visit('/preview/testclip.mp4');
    cy.wait('@thumbnail');
  });

  it('shows the first frame, with no color detector', () => {
    cy.get('img[alt*="First frame"]').should('be.visible');
    cy.get('[data-testid=color-picker]').should('not.exist');
    cy.get('[data-testid=threshold-slider]').should('not.exist');
    cy.get('[data-testid=binarized-canvas]').should('not.exist');
    cy.contains('Use as target color').should('not.exist');
  });

  it('ignores clicks on the frame until "Mark players", then takes two', () => {
    cy.get('[data-testid=seed-surface]').should('not.exist');
    markPlayers();
    cy.get('[data-testid=seed-p1]').should('exist');
    cy.get('[data-testid=seed-p2]').should('exist');
    cy.get('[data-testid=seed-surface]').should('not.exist');
  });

  it('plays the video, streamed from the server', () => {
    stubMedia();

    cy.get('[data-testid=video-player]').should('not.exist');
    cy.get('[data-testid=view-video]').click();
    cy.get('[data-testid=video-player]')
      .should('have.attr', 'src', '/api/media/testclip.mp4')
      .and('have.attr', 'controls');
    cy.wait('@media');
    // The browser read the file's header: it knows how long the clip is.
    cy.get('[data-testid=video-player]').should(($v) => {
      expect($v[0].duration).to.be.closeTo(3, 0.5);
    });
  });

  it('says so when the browser cannot play the video', () => {
    cy.intercept('GET', '/api/media/testclip.mp4', { statusCode: 404, body: { error: 'Video not found' } });
    cy.get('[data-testid=view-video]').click();
    cy.get('[data-testid=video-unplayable]').should('contain', 'can’t play this video');
  });

  it('switches back to the frame when marking players', () => {
    stubMedia();
    cy.get('[data-testid=view-video]').click();
    cy.get('[data-testid=mark-players]').click();
    cy.get('[data-testid=video-player]').should('not.exist');
    cy.get('[data-testid=seed-surface]').should('exist');
  });

  it('never asks the server for the color under a click', () => {
    cy.intercept('GET', '/sample/*', () => {
      throw new Error('the page should not sample colors');
    });
    markPlayers();
    cy.get('[data-testid=seed-row-p1]').should('not.contain', 'not set');
  });
});

describe('Job submission and tracking', () => {
  beforeEach(stubCommon);

  it('needs both players marked before it will process', () => {
    cy.visit('/preview/testclip.mp4');
    cy.wait('@thumbnail');
    cy.get('[data-testid=process-button]').should('be.disabled');
    cy.get('[data-testid=blocked-reason]').should('contain', 'Mark both players');
  });

  it('submits the seeds, polls the status, and links the finished CSV', () => {
    cy.intercept('POST', '/process/testclip.mp4*', (req) => {
      expect(req.query.p1Seed).to.match(/^\d+,\d+$/);
      expect(req.query.p2Seed).to.match(/^\d+,\d+$/);
      // The server still requires these; the tracker ignores them.
      expect(req.query.targetColor).to.eq('000000');
      expect(req.query.threshold).to.eq('0');
      req.reply({ statusCode: 202, body: { jobId: 'job-123' } });
    }).as('submit');

    // First poll reports processing, the next reports done.
    let polls = 0;
    cy.intercept('GET', '/process/job-123/status', (req) => {
      polls += 1;
      req.reply(
        polls === 1
          ? { statusCode: 200, body: { status: 'processing' } }
          : {
              statusCode: 200,
              body: { status: 'done', result: '/api/results/testclip.mp4.csv' },
            }
      );
    }).as('status');

    cy.visit('/preview/testclip.mp4');
    cy.wait('@thumbnail');
    markPlayers();
    cy.get('[data-testid=process-button]').click();
    cy.wait('@submit');

    cy.get('[data-testid=job-status]').should('contain', 'processing');
    cy.get('[data-testid=job-status]').should('contain', 'job-123');

    cy.wait('@status');
    cy.get('[data-testid=job-status]', { timeout: 10000 }).should('contain', 'done');
    cy.get('[data-testid=csv-link]').should('have.attr', 'href', '/api/results/testclip.mp4.csv');
  });

  it('shows the error the server reports for a failed job', () => {
    cy.intercept('POST', '/process/testclip.mp4*', {
      statusCode: 202,
      body: { jobId: 'job-bad' },
    });
    cy.intercept('GET', '/process/job-bad/status', {
      statusCode: 200,
      body: { status: 'error', error: 'Error processing video: Unexpected ffmpeg error' },
    }).as('status');

    cy.visit('/preview/testclip.mp4');
    cy.wait('@thumbnail');
    markPlayers();
    cy.get('[data-testid=process-button]').click();

    cy.get('[data-testid=job-error]', { timeout: 10000 }).should(
      'contain',
      'Unexpected ffmpeg error'
    );
  });

  it('surfaces a 400 from the server when submission is rejected', () => {
    cy.intercept('POST', '/process/testclip.mp4*', {
      statusCode: 400,
      body: { error: 'Unknown video: testclip.mp4' },
    }).as('submit');

    cy.visit('/preview/testclip.mp4');
    cy.wait('@thumbnail');
    markPlayers();
    cy.get('[data-testid=process-button]').click();
    cy.wait('@submit');

    cy.get('[data-testid=job-error]').should('contain', 'Unknown video');
  });
});
