// Not part of the test suite: drives the app against the REAL backend to
// capture the screenshots used in the README.
const shot = (name) => {
  cy.scrollTo('top', { ensureScrollable: false });
  cy.wait(250);
  cy.screenshot(name, { capture: 'fullPage' });
};

/** Clicks the two hands, left player first, at fractions of the frame. */
function markPlayers() {
  cy.get('[data-testid=mark-players]').click();
  for (const fx of [0.3, 0.75]) {
    cy.get('[data-testid=seed-surface]').then(($svg) => {
      const r = $svg[0].getBoundingClientRect();
      cy.wrap($svg).click(r.width * fx, r.height * 0.5);
    });
  }
}

describe('screenshots', () => {
  it('upload page', () => {
    cy.visit('/upload');
    shot('01-upload');
  });

  it('video chooser', () => {
    cy.visit('/videos');
    cy.get('[data-testid=video-card]').should('exist');
    shot('02-video-chooser');
  });

  it('players marked', () => {
    cy.visit('/preview/testclip.mp4');
    cy.get('img[alt*="First frame"]').should('be.visible');
    markPlayers();
    shot('03-players-marked');
  });

  it('job completes and links the CSV (real backend)', () => {
    cy.visit('/preview/testclip.mp4');
    cy.get('img[alt*="First frame"]').should('be.visible');
    markPlayers();
    cy.get('[data-testid=process-button]').click();
    cy.get('[data-testid=job-status]', { timeout: 60000 }).should('contain', 'done');
    cy.get('[data-testid=csv-link]').should('be.visible');
    shot('04-job-done');
  });
});
