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

Leading: the higher thumb leads once the height gap passes a margin. It keeps the lead until the gap shrinks below half that margin, so near-ties don't flicker back and forth.

Pinning: when one thumb is hidden and the other is visible, the visible player is pinning, and the 3-second timer starts. When both thumbs are visible, any pin is over and the timer resets.

Winning: a pin held for 3 seconds wins. All timing uses video timestamps instead of frame counts.

Missing data: a thumb that disappears briefly keeps its last position for a quarter second. If both thumbs vanish, the state freezes and the timer stops until they come back.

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




