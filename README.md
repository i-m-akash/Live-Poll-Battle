# Live Poll Battle

A real-time, interactive polling application built with React and WebSockets. Users can create or join poll rooms, vote on questions, and see results update live.

## Features

*   **Real-time Updates:** Votes and room state are instantly broadcast to all connected clients.
*   **Dynamic Polls:** Create rooms with custom questions and a list of options.
*   **Default Poll:** A default poll is configured for "Best Department in Corporate" with various department options, including HR, SDE, and Testing.
*   **Unique Room Codes:** Easily share and join specific poll rooms.
*   **Voting Window:** Each poll has a defined voting duration, after which voting closes automatically.
*   **Single Vote Per User:** Users can only vote once per poll room.

## Technologies Used

*   **Frontend:**
    *   React (with Hooks)
    *   WebSocket API
    *   HTML/CSS (for basic styling)
*   **Backend:**
    *   Node.js
    *   `ws` (WebSocket library)
    *   HTTP server

## Getting Started

Follow these instructions to get a copy of the project up and running on your local machine for development and testing purposes.

### Prerequisites

*   Node.js (LTS version recommended)
*   npm (comes with Node.js) or Yarn

### Installation

1.  **Clone the repository:**

    ```bash
    git clone https://github.com/i-m-akash/live-poll-battle
    cd live-poll-battle
    ```

2.  **Install backend dependencies:**

    Navigate into the `server` directory and install the `ws` package.

    ```bash
    cd server
    npm install ws
    # OR
    yarn add ws
    cd .. # Go back to the project root
    ```

3.  **Install frontend dependencies:**

    Navigate into the `client` directory and install React project dependencies.

    ```bash
    cd client
    npm install
    # OR
    yarn install
    cd .. # Go back to the project root
    ```

### Running the Application

This application consists of two parts: a backend WebSocket server and a frontend React application. Both need to be running.

#### 1. Start the Backend Server

Open a terminal and navigate to the `server` directory.

```bash
cd server
node index.js