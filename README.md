# Thumb War Tracker

This app accepts a video of two players engaging in a game of Thumb War and determines the winner. The left player is Player One and the right player is Player Two. 

Developed by Jaron Bautista & Seadrah Berger as a final project for SDEV 334 at Green River College, taught by Auberon Lopez.

Backend: Java + Maven, Bootstrap, FFmpeg
Frontend: Node.js + Vite

## How It Works

The backend determines where each thumb-tip is and generates a verdict on who is winning. It determines one round per video, and consecutive rounds are not recorded. The front-end plots a returned CSV representing the thumb states. There are four stages involved in the processing of the video:

1.) Finding Hands - The tracker marks skin pixels by comparing their values to green and blue, a calculation which allows for the entire hand to be considered, whether it be in light or shadow. It separates the player from the background.

2.) Preventing Merge - When the hands touch it is easy for them to blend into one shape. To remedy this, the user will click on each hand at the start to denote Player One and Player Two. Each frame, this point adjusts with the movements of the hands. It floods from this point to find the rest of the hand in that frame, only expanding to smooth pixels and not passing through harsh lines or shadows.

3.) Finding Thumbs - The thumb tip is found by the highest point of that player's region. The search stays near where the thumb tip was noticed in the prior frame to avoid jumping far away.

4.) Detecting a Pin - The tracker determines how high each thumb stands above the hand. When it drops below 70% of this height, it counts as "down". It is a pin when the other player's hand is on top of it. When both thumbs are down, the lower one is considered "pinned". Who is on top is decided in the last half-second, and the other player must be on top for 70% of that window to take over. After 3 seconds the player on top wins.

## Thumb States

The states of the thumbs are as follows:

**Leading**: the higher thumb leads once the height gap passes a margin. It keeps the lead until the gap shrinks below half that margin, so near-ties don't flicker back and forth.

**Pinning**: when one thumb is hidden and the other is visible, the visible player is pinning, and the 3-second timer starts. When both thumbs are visible, any pin is over and the timer resets.

**Winning**: a pin held for 3 seconds wins. All timing uses video timestamps instead of frame counts.

**Missing data**: a thumb that disappears briefly keeps its last position for a quarter second. If both thumbs vanish, the state freezes and the timer stops until they come back.

## To start:

1.) Build the processor jar. (Change the platform flag to match your machine! Linux is shown below, but some other options: windows-x86_64, macosx-x86_64 and macosx-arm64)

```
cd backend/processor
mvn clean package -DskipTests -Djavacpp.platform=linux-x86_64
```

2.) Start the server.
```
cd backend/server
mvn spring-boot:run
```

3.) Start the frontend, then open http://localhost:5173.

```
cd frontend
npm install
npm run dev
```

# Upload Info
What you upload and your results are private to your browser session and clear upon the end of the session. Up to 1GB per uploaded file is accepted, and up to 5 videos and 2GB can be used per session. There is no database connection.

## API Endpoints

The server runs on port 8081. Errors come back as `{"error": "message"}`. A filename can be one of your session's uploads or a sample video from `backend/server/data/videos`.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/videos` | Lists the sample videos everyone can use. Uploads are not included. |
| POST | `/api/uploads` | Uploads a video as multipart form field `file`. Returns 201 with `{filename, original, sizeBytes, uploadedAt}`. |
| GET | `/api/uploads` | Lists this session's uploads, newest first. |
| GET | `/thumbnail/{filename}` | The video's first frame as a JPEG. |
| GET | `/api/media/{filename}` | The video file, for playback. Supports seeking. |
| GET | `/preview/{filename}?p1Seed=X,Y&p2Seed=X,Y&frame=N` | Where the tracker finds each thumb tip on one frame. `frame` is optional and defaults to 0. |
| POST | `/process/{filename}` | Starts processing the video. Returns 202 with `{jobId}`. |
| GET | `/process/{jobId}/status` | `processing`, `done` with the result URL, or `error` with a message. |
| GET | `/api/results/{name}.csv` | A finished job's CSV. Only the session that ran the job can read it. |
| GET | `/sample/{filename}?x=X&y=Y` | The color at one pixel of the first frame. Not used by the app. |

**`POST /process` parameters**

| Parameter | Required | Meaning |
| --- | --- | --- |
| `p1Seed`, `p2Seed` | Yes, for a thumb-war run | A click on each player's hand, as `X,Y` in full-size video pixels. If P1 is to the right of P2, they are swapped so P1 is the left player. |
| `targetColor`, `threshold` | Yes | Left over from the original single-color detector. The thumb-war tracker ignores them, so any valid values work.|
| `pinHold` | No | Seconds a pin must hold to win. Defaults to 3. |
| `leadMargin` | No | Pixels one thumb must be above the other to lead. Defaults to a value based on video's width. |
| `start`, `end` | No | Only process this part of the video, in seconds. |

**`GET /preview` responses**: 200 with both tips, 400 for a bad request, 422 when the tracker can't produce that frame (for example, past the end of the video), and 500 if the tracker fails.

## CLI Usage

The tracker can also be run via CLI:

```
java -jar backend/processor/target/centroidFinder.jar <video> <hexColor> <threshold> [output.csv] \
    --seed=P1:X,Y --seed=P2:X,Y [options]
```

Example:

```
java -jar backend/processor/target/centroidFinder.jar game.mov 000000 0 game.csv \
    --seed=P1:146,1028 --seed=P2:738,1192
```

- The two `--seed` points are the middle of each player's hand.
- `hexColor` and `threshold` are required but ignored.
- The output CSV defaults to `tracks.csv`. Its columns are `seconds,p1x,p1y,p1src,p2x,p2y,p2src,state`.
- The last line printed is the verdict, for example `P2 wins at 8.21s.` or `No winner.`

| Option | Meaning |
| --- | --- |
| `--pin-hold=SEC` | Seconds a pin must hold to win. Defaults to 3. |
| `--lead-margin=PX` | Pixels one thumb must be above the other to lead. |
| `--start=S`, `--end=E` | Only process this part of the video, in seconds. |
| `--scale=F` | Decode the video at this scale, from 0 to 1. The tracker uses at most 0.7. |
| `--preview-frame=N` | Print frame N's thumb tips as JSON instead of writing a CSV. |

These options are accepted but ignored by the current tracker: `--crop`, `--inset`, `--min-size`, `--tip-radius`, `--pin-line`, `--pin-distance`.

Without any `--seed`, the jar runs the original single-color centroid finder, which does use `hexColor` and `threshold`.

## Testing

**Tracker** (from `backend/processor`):

```
mvn test -Djavacpp.platform=linux-x86_64
```

The clip scoreboard test runs real recordings listed in `src/test/resources/thumbwar/clips.tsv`. It looks for them in `backend/server/data/videos` and is skipped when they are not there.

**Server** (from `backend/server`):

```
mvn test                                    # everything this machine can run
mvn test -Dtest.excludedGroups=integration  # fast tests only
```

The integration tests need the tracker jar built and FFmpeg on your PATH. Without them, those tests are skipped.

**Frontend unit tests** (from `frontend`):

```
npm test
```

**End-to-end tests** (from `frontend`): start the dev server, then run Cypress in a second terminal. The backend does not need to be running.

```
npm run dev
npm run test:e2e
```

If Cypress fails to start from VS Code's terminal with "bad option" errors, run it as `env -u ELECTRON_RUN_AS_NODE npm run test:e2e`.


# Limitations
- Only the first win is determined
- Footage must be stable and from the side to work properly
- No data persistence 