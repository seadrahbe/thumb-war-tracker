/**
 * The upload page (the app's landing page) and the My uploads tab.
 *
 * Backend calls are stubbed with cy.intercept, as in the other specs, so mock
 * mode must be OFF. The "video" is a few bytes with a video extension: the
 * page only checks the name and size before sending it.
 */

const UPLOADED = {
  filename: 'my_game.mp4',
  original: 'my game.mp4',
  sizeBytes: 2048,
  uploadedAt: '2026-12-07T21:30:00Z',
};

function stubThumbnails() {
  cy.intercept('GET', '/thumbnail/*', {
    statusCode: 200,
    headers: { 'content-type': 'image/jpeg' },
    fixture: 'frame.jpg',
  }).as('thumbnail');
}

function pickFile(name, size = 2048) {
  cy.get('[data-testid=upload-input]').selectFile(
    { contents: Cypress.Buffer.alloc(size), fileName: name, mimeType: 'video/mp4' },
    { force: true }
  );
}

describe('navigation', () => {
  it('opens on the upload page with the Upload tab selected', () => {
    cy.visit('/');
    cy.location('pathname').should('eq', '/upload');
    cy.contains('h1', 'Upload a thumb war').should('be.visible');
    cy.get('[data-testid=tab-upload]').should('have.attr', 'aria-selected', 'true');
  });

  it('switches between the three tabs', () => {
    cy.intercept('GET', '/api/uploads', { statusCode: 200, body: [] });
    cy.intercept('GET', '/api/videos', { statusCode: 200, body: [] });
    cy.visit('/upload');

    cy.get('[data-testid=tab-uploads]').click();
    cy.location('pathname').should('eq', '/uploads');
    cy.contains('h1', 'My uploads').should('be.visible');

    cy.get('[data-testid=tab-videos]').click();
    cy.location('pathname').should('eq', '/videos');
    cy.contains('h1', 'All videos').should('be.visible');

    cy.get('[data-testid=tab-about]').click();
    cy.location('pathname').should('eq', '/about');
    cy.contains('h1', 'About').should('be.visible');

    cy.get('[data-testid=tab-upload]').click();
    cy.location('pathname').should('eq', '/upload');
  });

  it('shows the title between two thumbs, the second one mirrored', () => {
    cy.visit('/upload');
    cy.get('[data-testid=brand]').should('contain', 'Thumb War Tracker');
    cy.get('[data-testid=brand] [aria-label="thumbs up"]').should('have.length', 2);
  });

  it('has no footer tagline', () => {
    cy.visit('/upload');
    cy.contains('I declare a thumb war').should('not.exist');
  });
});

describe('uploading', () => {
  beforeEach(() => cy.visit('/upload'));

  it('sends the file as multipart "file" and offers to open it', () => {
    cy.intercept('POST', '/api/uploads', (req) => {
      expect(req.headers['content-type']).to.include('multipart/form-data');
      // Multipart bodies arrive as raw bytes.
      const body =
        typeof req.body === 'string' ? req.body : new TextDecoder().decode(req.body);
      expect(body).to.include('name="file"');
      expect(body).to.include('filename="my game.mp4"');
      req.reply({ statusCode: 201, body: UPLOADED });
    }).as('upload');

    pickFile('my game.mp4');
    cy.wait('@upload');

    cy.get('[data-testid=upload-done]').should('contain', 'my_game.mp4');
    cy.get('[data-testid=open-upload]')
      .should('have.attr', 'href', '/preview/my_game.mp4');
  });

  it('refuses a file that is not a video without contacting the server', () => {
    cy.intercept('POST', '/api/uploads', () => {
      throw new Error('should not upload');
    });
    pickFile('notes.txt');
    cy.get('[data-testid=upload-error]').should('contain', 'not a video');
  });

  it("shows the server's error", () => {
    cy.intercept('POST', '/api/uploads', {
      statusCode: 400,
      body: { error: 'Only video files can be uploaded.' },
    }).as('upload');
    pickFile('clip.mp4');
    cy.wait('@upload');
    cy.get('[data-testid=upload-error]').should('contain', 'Only video files can be uploaded.');
  });
});

describe('My uploads', () => {
  it("lists this session's uploads as cards that open the preview", () => {
    stubThumbnails();
    cy.intercept('GET', '/api/uploads', {
      statusCode: 200,
      body: [UPLOADED, { ...UPLOADED, filename: 'older.mov', sizeBytes: 3 * 1024 * 1024 }],
    }).as('uploads');

    cy.visit('/uploads');
    cy.wait('@uploads');

    cy.get('[data-testid=video-card]').should('have.length', 2);
    cy.get('[data-testid=video-card]').first().should('contain', 'my_game.mp4').and('contain', '2.0 KB');
    cy.get('[data-testid=video-card]').last().should('contain', '3.0 MB');

    cy.get('[data-testid=video-card]').first().click();
    cy.location('pathname').should('eq', '/preview/my_game.mp4');
  });

  it('shows an empty state with a way to upload', () => {
    cy.intercept('GET', '/api/uploads', { statusCode: 200, body: [] }).as('uploads');
    cy.visit('/uploads');
    cy.wait('@uploads');
    cy.get('[data-testid=no-uploads]').should('contain', 'Nothing uploaded yet');
    cy.get('[data-testid=no-uploads]').contains('a', 'Upload a video').click();
    cy.location('pathname').should('eq', '/upload');
  });
});
