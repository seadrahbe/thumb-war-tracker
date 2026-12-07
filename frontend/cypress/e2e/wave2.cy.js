/**
 * Wave 2/3 UI: seed picker, seed order, game settings, tip preview, and a
 * finished job's verdict and chart.
 *
 * Same approach as app.cy.js: every backend call is stubbed with cy.intercept,
 * so nothing here needs the Java server, and mock mode must be OFF (the
 * intercepts only see requests the app really makes).
 *
 * The frame is the fixture frame.jpg, 320x240. Seed positions are given in
 * FRAME pixels, so the assertions hold at any viewport size.
 */

const VIDEO = 'testclip.mp4';
const FRAME = { width: 320, height: 240 };
const LEFT = { x: 100, y: 100 };
const RIGHT = { x: 250, y: 100 };

/** Sets a React-controlled input's value the way a user would (see app.cy.js). */
function setReactInput(selector, value) {
  cy.get(selector).then(($el) => {
    const el = $el[0];
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

/** Clicks the element at a point given in frame pixels, whatever its CSS size. */
function clickFramePoint(selector, x, y) {
  cy.get(selector).then(($el) => {
    const rect = $el[0].getBoundingClientRect();
    cy.wrap($el).click((x / FRAME.width) * rect.width, (y / FRAME.height) * rect.height);
  });
}

function placeSeeds(p1, p2) {
  cy.get('[data-testid=mark-players]').click();
  clickFramePoint('[data-testid=seed-surface]', p1.x, p1.y);
  clickFramePoint('[data-testid=seed-surface]', p2.x, p2.y);
}

function stubCommon() {
  cy.intercept('GET', '/api/videos', { statusCode: 200, body: [VIDEO] });
  cy.intercept('GET', '/thumbnail/*', {
    statusCode: 200,
    headers: { 'content-type': 'image/jpeg' },
    fixture: 'frame.jpg',
  }).as('thumbnail');
}

function stubSample(color = 'FFA200') {
  cy.intercept('GET', `/sample/${VIDEO}*`, { statusCode: 200, body: { color } }).as('sample');
}

function openPreview() {
  stubCommon();
  stubSample();
  cy.visit(`/preview/${VIDEO}`);
  cy.wait('@thumbnail');
}

describe('seed picker', () => {
  beforeEach(openPreview);

  it('starts in crop mode, so existing behavior is unchanged', () => {
    cy.get('[data-testid=crop-surface]').should('exist');
    cy.get('[data-testid=seed-surface]').should('not.exist');
  });

  it('tells the user to click the hand, and which player is P1', () => {
    cy.get('[data-testid=seed-panel]').should('contain', 'middle of each player');
    cy.get('[data-testid=seed-panel]').should('contain', 'P1 is the player on the left');
  });

  it('places P1 then P2, then hands the surface back to cropping', () => {
    cy.get('[data-testid=mark-players]').click();
    cy.get('[data-testid=seed-surface]').should('exist');

    clickFramePoint('[data-testid=seed-surface]', LEFT.x, LEFT.y);
    cy.get('[data-testid=seed-row-p1]').should('not.contain', 'not set');
    cy.get('[data-testid=seed-row-p2]').should('contain', 'not set');

    clickFramePoint('[data-testid=seed-surface]', RIGHT.x, RIGHT.y);
    cy.get('[data-testid=seed-row-p2]').should('not.contain', 'not set');

    cy.get('[data-testid=seed-surface]').should('not.exist');
    cy.get('[data-testid=crop-surface]').should('exist');
  });

  it('asks /sample for the clicked pixel, in frame coordinates', () => {
    cy.get('[data-testid=mark-players]').click();
    clickFramePoint('[data-testid=seed-surface]', LEFT.x, LEFT.y);

    cy.wait('@sample').its('request.query').then((q) => {
      // Rounding in the pointer-to-pixel conversion can move it by one.
      expect(Number(q.x)).to.be.closeTo(LEFT.x, 1);
      expect(Number(q.y)).to.be.closeTo(LEFT.y, 1);
    });
  });

  it('shows the sampled color, and "Use as target color" copies it to the picker', () => {
    cy.get('[data-testid=mark-players]').click();
    clickFramePoint('[data-testid=seed-surface]', LEFT.x, LEFT.y);

    cy.get('[data-testid=seed-row-p1]').should('contain', 'FFA200');
    cy.get('[data-testid=seed-row-p1]').contains('button', 'Use as target color').click();
    cy.get('[data-testid=color-picker]').should('have.value', '#ffa200');
  });

  it('keeps the seed and warns when /sample fails', () => {
    cy.intercept('GET', `/sample/${VIDEO}*`, {
      statusCode: 400,
      body: { error: 'x and y must be inside the frame (320x240)' },
    });
    cy.get('[data-testid=mark-players]').click();
    clickFramePoint('[data-testid=seed-surface]', LEFT.x, LEFT.y);

    cy.get('[data-testid=seed-p1]').should('exist');
    cy.get('[data-testid=seed-panel]').should('contain', 'Could not read the color');
  });

  it('draws the markers on both images, and Reset clears them', () => {
    placeSeeds(LEFT, RIGHT);

    cy.get('[data-testid=seed-p1]').should('have.length', 2); // original + binarized
    cy.get('[data-testid=seed-p2]').should('have.length', 2);

    cy.contains('button', 'Reset seeds').click();
    cy.get('[data-testid=seed-p1]').should('not.exist');
    cy.get('[data-testid=seed-p2]').should('not.exist');
    cy.get('[data-testid=seed-row-p1]').should('contain', 'not set');
  });
});

describe('seed order', () => {
  beforeEach(openPreview);

  it('accepts P1 on the left', () => {
    placeSeeds(LEFT, RIGHT);
    cy.get('[data-testid=seed-order-warning]').should('not.exist');
    cy.get('[data-testid=process-button]').should('not.be.disabled');
  });

  it('warns when P1 is on the right, blocks Process, and Swap fixes it', () => {
    placeSeeds(RIGHT, LEFT);
    cy.get('[data-testid=seed-order-warning]').should('be.visible');
    cy.get('[data-testid=process-button]').should('be.disabled');
    cy.get('[data-testid=blocked-reason]').should('contain', 'Swap the seeds');

    cy.get('[data-testid=swap-seeds]').click();
    cy.get('[data-testid=seed-order-warning]').should('not.exist');
    cy.get('[data-testid=process-button]').should('not.be.disabled');
  });
});

describe('game settings and job parameters', () => {
  beforeEach(() => {
    openPreview();
    cy.intercept('GET', '/process/job-3/status', { statusCode: 200, body: { status: 'processing' } });
  });

  it('sends the seeds and settings when both players are marked', () => {
    cy.intercept('POST', `/process/${VIDEO}*`, (req) => {
      expect(req.query.p1Seed).to.match(/^\d+,\d+$/);
      expect(req.query.p2Seed).to.match(/^\d+,\d+$/);
      expect(req.query.pinHold).to.eq('4');
      expect(req.query.leadMargin).to.eq('10');
      req.reply({ statusCode: 202, body: { jobId: 'job-3' } });
    }).as('submit');

    placeSeeds(LEFT, RIGHT);
    setReactInput('[data-testid=pin-hold] input', '4');
    setReactInput('[data-testid=lead-margin] input', '10');
    cy.get('[data-testid=process-button]').click();
    cy.wait('@submit');
  });

  it('leaves blank settings out, so the processor uses its defaults', () => {
    cy.intercept('POST', `/process/${VIDEO}*`, (req) => {
      expect(req.query).to.have.property('p1Seed');
      expect(req.query).to.not.have.property('pinHold');
      expect(req.query).to.not.have.property('leadMargin');
      req.reply({ statusCode: 202, body: { jobId: 'job-3' } });
    }).as('submit');

    placeSeeds(LEFT, RIGHT);
    cy.get('[data-testid=process-button]').click();
    cy.wait('@submit');
  });

  it('sends none of it without seeds: the single-target job is unchanged', () => {
    cy.intercept('POST', `/process/${VIDEO}*`, (req) => {
      expect(req.query).to.have.property('targetColor');
      expect(req.query).to.have.property('threshold');
      expect(req.query).to.not.have.property('p1Seed');
      expect(req.query).to.not.have.property('pinHold');
      req.reply({ statusCode: 202, body: { jobId: 'job-3' } });
    }).as('submit');

    setReactInput('[data-testid=pin-hold] input', '4'); // set, but no seeds to go with it
    cy.get('[data-testid=process-button]').click();
    cy.wait('@submit');
  });

  it('blocks Process while a setting is invalid', () => {
    setReactInput('[data-testid=pin-hold] input', '0');
    cy.get('[data-testid=game-settings]').should('contain', 'greater than 0');
    cy.get('[data-testid=process-button]').should('be.disabled');

    setReactInput('[data-testid=pin-hold] input', '3');
    cy.get('[data-testid=process-button]').should('not.be.disabled');
  });
});

describe('tip preview', () => {
  beforeEach(openPreview);

  it('is disabled until both players are marked', () => {
    cy.get('[data-testid=preview-tips]').should('be.disabled');
  });

  it('shows a found tip, a covered tip, and draws the found one', () => {
    cy.intercept(
      { method: 'GET', pathname: `/preview/${VIDEO}`, resourceType: 'fetch' },
      {
        statusCode: 200,
        body: {
          frame: 0,
          seconds: 0,
          merged: true,
          p1: { found: true, x: 100, y: 60, src: 'MERGED' },
          p2: { found: false, src: 'MISSING' },
        },
      }
    ).as('preview');

    placeSeeds(LEFT, RIGHT);
    cy.get('[data-testid=preview-tips]').click();

    cy.wait('@preview').its('request.query').then((q) => {
      expect(q.p1Seed).to.match(/^\d+,\d+$/);
      expect(q.p2Seed).to.match(/^\d+,\d+$/);
    });
    cy.get('[data-testid=tip-row-p1]').should('contain', '100, 60');
    cy.get('[data-testid=tip-row-p2]').should('contain', 'covered');
    cy.get('[data-testid=tip-p1]').should('exist');
    cy.get('[data-testid=tip-p2]').should('not.exist');
  });

  it('shows the backend error for a failed frame', () => {
    cy.intercept(
      { method: 'GET', pathname: `/preview/${VIDEO}`, resourceType: 'fetch' },
      { statusCode: 500, body: { frame: 0, error: 'No hand found near the P1 seed' } }
    );
    placeSeeds(LEFT, RIGHT);
    cy.get('[data-testid=preview-tips]').click();
    cy.get('[data-testid=tip-preview-error]').should('contain', 'No hand found');
  });
});

describe('finished job: verdict and chart', () => {
  beforeEach(() => {
    stubCommon();
    cy.intercept('POST', `/process/${VIDEO}*`, { statusCode: 202, body: { jobId: 'job-1' } });
    cy.intercept('GET', '/process/job-1/status', {
      statusCode: 200,
      body: { status: 'done', result: `/api/results/${VIDEO}.csv` },
    });
    cy.intercept('GET', `/api/results/${VIDEO}.csv`, {
      statusCode: 200,
      headers: { 'content-type': 'text/csv' },
      fixture: 'sample-tracks.csv',
    }).as('csv');

    cy.visit(`/preview/${VIDEO}`);
    cy.wait('@thumbnail');
    cy.get('[data-testid=process-button]').click();
    cy.wait('@csv');
  });

  it('shows the verdict from the state column', () => {
    cy.get('[data-testid=verdict]').should('contain', 'P2 wins at');
  });

  it('draws the track chart', () => {
    cy.get('[data-testid=track-chart]').should('exist');
  });

  it('renders MERGED, PREDICTED and MISSING stretches distinctly', () => {
    cy.get('[data-testid=track-chart] polyline[data-src="MERGED"]').should('exist');
    cy.get('[data-testid=track-chart] polyline[data-src="PREDICTED"]').should('exist');
    cy.get('[data-testid^=missing-]').should('exist');
  });

  it('"Start another" clears the finished job', () => {
    cy.contains('button', 'Start another').click();
    cy.get('[data-testid=job-status]').should('not.exist');
    cy.get('[data-testid=verdict]').should('not.exist');
  });
});

describe('finished job with an old-format CSV', () => {
  it('shows a readable error instead of a broken chart', () => {
    stubCommon();
    cy.intercept('POST', `/process/${VIDEO}*`, { statusCode: 202, body: { jobId: 'job-2' } });
    cy.intercept('GET', '/process/job-2/status', {
      statusCode: 200,
      body: { status: 'done', result: `/api/results/${VIDEO}.csv` },
    });
    cy.intercept('GET', `/api/results/${VIDEO}.csv`, {
      statusCode: 200,
      headers: { 'content-type': 'text/csv' },
      body: 'seconds,x,y\n0.000,10,20\n',
    }).as('csv');

    cy.visit(`/preview/${VIDEO}`);
    cy.wait('@thumbnail');
    cy.get('[data-testid=process-button]').click();
    cy.wait('@csv');

    cy.get('[data-testid=job-status]').should('contain', 'done');
    cy.get('[data-testid=csv-link]').should('exist'); // the download still works
    cy.get('.MuiAlert-root').should('contain', 'Unexpected CSV header');
    cy.get('[data-testid=track-chart]').should('not.exist');
  });
});