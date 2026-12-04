# COMP7082_Group19_BrainBot
A Discord bot for creating, studying, and sharing flashcards in any Discord server.

## Prerequisites
Before setting up the project, make sure you have the following installed:
- [Node.js](https://nodejs.org) v22 (LTS) or newer
- [Git](https://git-scm.com)
- To run the bot (optional for reviewers): a Discord application and bot token (see step 4) and a MongoDB database, for example a free MongoDB Atlas cluster
- To run the tests: nothing else. The tests use a temporary in-memory database, so no accounts or secrets are needed.

## Setup & Installation

### 1. Clone the Repository
Open your terminal and clone the project to your local machine:
```bash
git clone https://github.com/iXelias/COMP7082_Group19_BrainBot.git
cd COMP7082_Group19_BrainBot
```

### 2. Install Dependencies
Install all required Node packages (`discord.js`, `mongoose`, `dotenv`):
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` (or create a new `.env` file in the root folder) and fill in the required values:
```env
MONGODB_URI=your_mongodb_atlas_connection_string
DISCORD_TOKEN=your_discord_bot_token
```
- **MONGODB_URI:** The MongoDB Atlas connection string (ask a team member for it or create a free MongoDB Atlast cluster and paste its connection string; never commit it).
- **DISCORD_TOKEN:** The BrainBot token from the Discord Developer Portal.

### 4. Discord Developer Portal & Bot Invite (First-Time Setup)
If you are running your own test instance of the bot:
1. Open the [Discord Developer Portal](https://discord.com/developers/home) and select the application.
2. Go to the **Bot** tab, enable **Message Content Intent**, and copy your **Token** for the `.env` file.
3. Go to **OAuth2 > URL Generator**, check `bot` and `applications.commands`, select `Send Messages` / `Read Message History` permissions, and open the generated URL to invite the bot to your test server.

### 5. Run the Bot
Start the bot from the root directory:
```bash
node index.js
```

**Expected Console Output:**
```text
Loaded command: /create-card (createCard.js)
Loaded command: /create-deck (createDeck.js)
Loaded command: /delete-card (deleteCard.js)
Loaded command: /delete-deck (deleteDeck.js)
Loaded command: /edit-card (editCard.js)
Loaded command: /list-cards (listCards.js)
Loaded command: /list-decks (listDecks.js)
Loaded command: /progress (progress.js)
Loaded command: /quiz (quiz.js)
Loaded command: /share-deck (shareDeck.js)
Bot is online as BrainBot#1176
Connected to MongoDB
Started refreshing 10 application commands.
Successfully reloaded application commands.
```

## Verifying Setup & Available Commands
Once the bot is online in Discord (press `Ctrl + R` in Discord if slash commands do not appear immediately):
- `!ping` — Quick connectivity test (bot replies `Pong!`).
- `/create-deck` — Create a new flashcard deck.
- `/list-decks` — View your decks and decks shared in this server, with the creator's name beside shared ones.
- `/create-card` — Add a question and answer to a deck.
- `/list-cards` — View all flashcards inside a deck.
- `/quiz` — Review a deck one card at a time with Reveal, Correct, Incorrect and Skip buttons, and see a score summary at the end.
- `/delete-card` — Delete a specific flashcard from a deck.
- `/delete-deck` — Delete a deck and all flashcards inside it.
- `/edit-card` — Edit the question, answer or image of a flashcard.
- `/share-deck` — Share one of your decks with everyone in the server.
- `/progress` — See how many cards you have reviewed, how many you knew, and your accuracy per deck.

### Running Tests
The tests use a temporary in-memory MongoDB, so they need no credentials and never touch real data.

- `npm test` — run everything
- `npm run test:unit` — unit tests for the deck and flashcard services
- `npm run test:functional` — functional tests for full user flows (sharing, review results, quiz sessions)

GitHub Actions runs a Build job (install and syntax check), then the unit and functional tests, on every push.

## Database Schema
BrainBot uses MongoDB with Mongoose. There are three collections.

### Deck
- `title` (String, required, 1–100 characters)
- `description` (String, optional, up to 300 characters)
- `topic` (String, optional)
- `ownerId` (String, required): Discord user ID of the creator
- `isShared` (Boolean, default false): whether the deck is shared with a server
- `guildId` (String, default null): Discord server ID the deck is shared with
- `createdAt`, `updatedAt` (Date, automatic)

### Flashcard
- `deckId` (ObjectId, required): the deck the card belongs to
- `question` (String, required, 1–500 characters)
- `answer` (String, required, 1–500 characters)
- `imageUrl` (String, optional): image attached to the card
- `createdAt`, `updatedAt` (Date, automatic)

### ReviewResult
- `userId` (String, required): Discord user ID of the reviewer
- `deckId` (ObjectId, required): the deck that was reviewed
- `cardId` (ObjectId, required): the flashcard that was answered
- `result` (String, required): `correct` or `incorrect`
- `createdAt`, `updatedAt` (Date, automatic)
- `sessionId` (String, required): groups the answers from one quiz run

### Relationships and Rules
- One deck has many flashcards, and each flashcard belongs to one deck.
- A user cannot have two decks with the same title (not case-sensitive).
- A deck cannot have two flashcards with the same question (not case-sensitive).
- Only a deck's creator can share, edit or delete it, and sharing only works inside a Discord server.
- A shared deck can be reviewed by everyone in the server it was shared in.
- Each Correct or Incorrect answer in a quiz is saved as a ReviewResult. Skipped cards are not saved.
- Deleting a deck deletes its flashcards.

## Core Workflow to Verify
1. Run `/create-deck` with a title such as "Biology". The bot confirms the deck was created.
2. Run `/create-card` twice to add two questions and answers to that deck.
3. Run `/list-cards` on the deck. Both cards appear.
4. Run `/quiz` on the deck. Press Reveal, then Correct, Incorrect or Skip for each card. A summary shows the counts and accuracy.
5. Run `/progress`. Your totals and recent sessions appear.
6. Run `/share-deck` on the deck. A second user in the same server runs `/list-decks` and sees it with your name. They can review it with `/quiz` but cannot edit or delete it.
7. Run `/edit-card`, then `/delete-card` (it asks for confirmation first).

## Known Issues and Limitations
- A deck can be shared with only one server at a time, and there is no way to unshare it.
- Decks cannot be renamed, and there is no search, filter or card prioritisation.
- There is no leaderboard. Progress is shown as totals, per-deck accuracy and recent sessions.
- Skipped cards are not recorded in review results.
- The deck list shows at most 25 decks.
- Images are stored as Discord attachment links, which may stop loading over time.
- A quiz in progress ends if the bot restarts.
- Each passing build on main is copied to the host automatically by a self hosted runner. The bot is restarted manually by the team member who hosts it.

## Security
- Secrets (`DISCORD_TOKEN`, `MONGODB_URI`) are read from environment variables, and `.env` is git-ignored.
- The database user has read/write access only.
- All commands check ownership on the server side, and input lengths are validated.
- The deploy runner is self hosted, so outside contributors workflow runs require approval and the runner is removed after the course.

## Setup Verification & Issues Log
*(For Sprint Verification: Have a teammate follow these steps from scratch and document any setup issues or fixes below.)*

| Date | Tester | Result | Issues Encountered & Resolution |
| :--- | :--- | :--- | :--- |
| YYYY-MM-DD | Name | Pass / Fail | e.g., Slash commands took 5 mins to appear; resolved with `Ctrl + R` on Windows or 'Cmd + R' on Mac in Discord. |
