package io.github.jaronie.centroidFinder.game;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

import io.github.jaronie.centroidFinder.image.Coordinate;

class ThumbWarRefereeTest {

    // pinLine 150, pinDistance 40, hold 3.0 s, leadMargin 12 (release 6), tolerance 0.5 s
    private static ThumbWarReferee referee() {
        return new ThumbWarReferee(new ThumbWarReferee.Config(150, 40, 3.0, 12, 0.5));
    }

    // ADAPT to TipResult's real constructor / factory.
    private static FrameTips at(double t, int p1y, int p2y) {
        return new FrameTips(t,
                new TipResult(Player.P1, new Coordinate(300, p1y), TipSource.MERGED),
                new TipResult(Player.P2, new Coordinate(320, p2y), TipSource.MERGED));
    }

    @Test
    void leadOpensAtMarginAndHoldsUntilHalf() {
        ThumbWarReferee r = referee();
        assertEquals(GameState.NEUTRAL,   r.judge(at(0.0, 90, 100))); // gap 10
        assertEquals(GameState.P1_LEADING, r.judge(at(0.1, 90, 102))); // gap 12
        assertEquals(GameState.P1_LEADING, r.judge(at(0.2, 90, 98)));  // gap 8: held
        assertEquals(GameState.NEUTRAL,   r.judge(at(0.3, 90, 95)));  // gap 5: released
    }

    @Test
    void heldPinWinsAndStaysWon() {
        ThumbWarReferee r = referee();
        assertEquals(GameState.P1_PINNING, r.judge(at(0.0, 190, 205)));
        assertEquals(GameState.P1_PINNING, r.judge(at(2.9, 190, 205)));
        assertEquals(GameState.P1_WINS,    r.judge(at(3.0, 190, 205)));
        assertEquals(GameState.P1_WINS,    r.judge(at(3.5, 90, 300))); // terminal
    }

    @Test
    void pinBrokenJustShortOfHoldDoesNotWin() {
        ThumbWarReferee r = referee();
        r.judge(at(0.0, 190, 205));
        assertEquals(GameState.P1_LEADING, r.judge(at(2.9, 100, 205))); // rose above the line
        assertEquals(GameState.P1_PINNING, r.judge(at(3.0, 190, 205))); // new pin, timer reset
    }

@Test
void longMissingStretchFreezesTheHoldTimer() {
    ThumbWarReferee r = referee();   // tolerance 0.5 s, hold 3.0 s
    r.judge(at(0.0, 190, 205));      // pin starts
    r.judge(at(1.0, 190, 205));
    r.judge(at(2.0, 190, 205));

    // Tips vanish from 2.1 s to 3.5 s. Only the first 0.5 s is covered by
    // the tolerance; the rest must not count toward the hold. Without the
    // freeze, the pin would be won at 3.0 s.
    for (int i = 21; i <= 35; i++) {
        r.judge(FrameTips.missing(i / 10.0));
    }

    assertEquals(GameState.P1_PINNING, r.judge(at(3.6, 190, 205)));
    assertEquals(GameState.P1_PINNING, r.judge(at(3.8, 190, 205)));
    assertEquals(GameState.P1_WINS,    r.judge(at(4.3, 190, 205)));
}

    // ---------- the clip ends mid-pin ----------

    /** P1 visible, P2 covered: P1 is pinning (covered-only referee). */
    private static FrameTips p2Covered(double t) {
        return new FrameTips(t,
                new TipResult(Player.P1, new Coordinate(300, 190), TipSource.MERGED),
                TipResult.missing(Player.P2));
    }

    private static ThumbWarReferee coveredOnly() {
        return new ThumbWarReferee(new ThumbWarReferee.Config(150, 40, 3.0, 12, 0.5).pinningOnlyWhenCovered());
    }

    @Test
    void clipEndingMidPinGoesToThePinner() {
        ThumbWarReferee r = coveredOnly();
        assertEquals(GameState.P1_PINNING, r.judge(p2Covered(0.0)));
        assertEquals(GameState.P1_PINNING, r.judge(p2Covered(1.5)));   // only 1.5 s of the 3
        assertEquals(GameState.P1_WINS, r.finish(1.5));
        assertTrue(r.endedMidPin());
    }

    @Test
    void briefLeadingBlipAtTheEndStillCounts() {
        // The tracker re-finds the pinned thumb on the last frames: P1 only leads.
        ThumbWarReferee r = coveredOnly();
        r.judge(p2Covered(0.0));
        r.judge(p2Covered(1.0));
        assertEquals(GameState.P1_LEADING, r.judge(at(1.1, 190, 220)));
        assertEquals(GameState.P1_LEADING, r.judge(at(1.2, 190, 220)));
        assertEquals(GameState.P1_WINS, r.finish(1.2));
    }

    @Test
    void pinOlderThanTheGraceDoesNotWin() {
        ThumbWarReferee r = coveredOnly();
        r.judge(p2Covered(0.0));
        r.judge(at(0.3, 190, 220));
        assertEquals(GameState.P1_LEADING, r.judge(at(1.0, 190, 220)));  // 1.0 s since the pin
        assertEquals(GameState.P1_LEADING, r.finish(1.0));
        assertFalse(r.endedMidPin());
    }

    @Test
    void pinBrokenByTheOtherPlayerDoesNotWin() {
        ThumbWarReferee r = coveredOnly();
        r.judge(p2Covered(0.0));
        assertEquals(GameState.P2_LEADING, r.judge(at(0.1, 220, 190)));  // P2 back on top
        assertEquals(GameState.P2_LEADING, r.finish(0.1));
    }

    @Test
    void finishKeepsAnEarlierWin() {
        ThumbWarReferee r = referee();
        r.judge(at(0.0, 190, 205));
        assertEquals(GameState.P1_WINS, r.judge(at(3.0, 190, 205)));
        assertEquals(GameState.P1_WINS, r.finish(3.5));
        assertFalse(r.endedMidPin());
    }

    // ---------- pin grace: a brief break does not restart the count ----------

    /** P2 visible, P1 covered: P2 is pinning (covered-only referee). */
    private static FrameTips p1Covered(double t) {
        return new FrameTips(t, TipResult.missing(Player.P1),
                new TipResult(Player.P2, new Coordinate(320, 190), TipSource.MERGED));
    }

    private static ThumbWarReferee withGrace(double grace) {
        return new ThumbWarReferee(new ThumbWarReferee.Config(150, 40, 3.0, 12, 0.5)
                .pinningOnlyWhenCovered().withPinGrace(grace));
    }

    /** Pins from 0.0 to 1.0, blips (both thumbs seen) at {@code blipAt}, pins again from {@code resumeAt}. */
    private static void pinWithBlip(ThumbWarReferee r, double blipAt, double resumeAt) {
        r.judge(p2Covered(0.0));
        r.judge(p2Covered(1.0));
        assertEquals(GameState.P1_LEADING, r.judge(at(blipAt, 190, 220)), "the blip is still reported");
        r.judge(p2Covered(resumeAt));
    }

    @Test
    void briefBreakKeepsTheCountWithGrace() {
        ThumbWarReferee r = withGrace(0.3);
        pinWithBlip(r, 1.1, 1.2);
        assertEquals(GameState.P1_PINNING, r.judge(p2Covered(2.9)));
        assertEquals(GameState.P1_WINS, r.judge(p2Covered(3.0)));      // counted from 0.0
    }

    @Test
    void withoutGraceTheCountRestarts() {
        ThumbWarReferee r = withGrace(0);
        pinWithBlip(r, 1.1, 1.2);
        assertEquals(GameState.P1_PINNING, r.judge(p2Covered(3.0)));   // counted from 1.2
        assertEquals(GameState.P1_WINS, r.judge(p2Covered(4.2)));
    }

    @Test
    void breakLongerThanTheGraceRestartsTheCount() {
        ThumbWarReferee r = withGrace(0.3);
        pinWithBlip(r, 1.1, 1.5);                                       // 0.4 s since the break
        assertEquals(GameState.P1_PINNING, r.judge(p2Covered(3.0)));
        assertEquals(GameState.P1_WINS, r.judge(p2Covered(4.5)));      // counted from 1.5
    }

    @Test
    void theOtherPlayerDoesNotInheritTheCount() {
        ThumbWarReferee r = withGrace(0.3);
        r.judge(p2Covered(0.0));
        r.judge(p2Covered(2.5));
        assertEquals(GameState.P2_LEADING, r.judge(at(2.6, 220, 190)));
        assertEquals(GameState.P2_PINNING, r.judge(p1Covered(2.7)));
        assertEquals(GameState.P2_PINNING, r.judge(p1Covered(3.5)));   // P2's own count, from 2.7
        assertEquals(GameState.P2_WINS, r.judge(p1Covered(5.7)));
    }
}