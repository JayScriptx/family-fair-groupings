# Family Fair Groupings

A modern, responsive web application for organizing family reunion games and sports fests with fair, balanced team rosters.

## Features Implemented

1. **Event Gate & Session Management**:
   - Start any event by name (e.g. "Alburo Clan Reunion 2026") or resume saved events.
   - One-click **"Try with Sample Families"** featuring Alburo Family, Nono Family, Santos Family, Reyes Family, and Cruz Family.
   - Full JSON backup export & restore for easy transfers.

2. **Flexible Families & Members**:
   - Add unlimited families (e.g., *Alburo Family*).
   - Add members individually or in bulk (comma-separated or line-separated).
   - Mark members as present or resting.
   - Shows individual games played and win counts on member badges.

3. **Fair Grouping & Family Borrowing Algorithm**:
   - Set any target size per group (e.g. 10 members).
   - **Borrowing strictly by family**: If a family needs 3, it borrows 3 from a single donor family (e.g. Nono Family); if Nono only has 2, it takes 2 and borrows the remainder from another family.
   - **Small Family Joining**: If two small groups have 5 each, joins them into a single 10-person team formatted as `Group 1 / Group 2`.
   - **Fair Member Rotation**: Prioritizes family members who have played fewer games so everyone gets turns.

4. **Live Late Join During Ongoing Games**:
   - Family members arriving late can be added directly while a game is ongoing.
   - Automatically slotted into an open roster spot if available, otherwise held in the free bench pool.

5. **2-Step Game Flow**:
   - **Step 1: Setup & Preview**: Enter the game name (e.g. *Sack Race*), target members, and pick participating families. View the initial family lists.
   - **Step 2: Fill & Balance**: Click to automatically borrow and balance rosters, view borrowed tags, record winners, and archive games.

6. **Leaderboards & History**:
   - Family leaderboard with wins and win rate percentages.
   - Individual MVP board tracking games played and won.
   - Full history with detailed past team rosters.

## Deploying to Vercel

This project is configured and ready for Vercel:

1. Push this directory to your GitHub / GitLab repository.
2. In [Vercel](https://vercel.com), click **Add New Project** and import the repository.
3. Framework Preset: **Vite**
4. Build Command: `npm run build`
5. Output Directory: `dist`
6. Click **Deploy**!
