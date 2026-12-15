# Notion Integration Setup

## Overview
The app now supports bidirectional sync with Notion - push your notes to Notion and pull notes from Notion into the app.

## Setup Steps

### 1. Create a Notion Integration
1. Go to https://www.notion.so/my-integrations
2. Click "New integration"
3. Give it a name (e.g., "MyNotes Sync")
4. Select the workspace
5. Copy the **Integration Token** (starts with `secret_`)

### 2. Create a Notion Database
1. In Notion, create a new database (table or board view)
2. Add a "title" property (should exist by default)
3. Share the database with your integration:
   - Click "Share" on the database
   - Invite your integration
4. Copy the **Database ID** from the URL:
   - URL format: `https://notion.so/workspace/DATABASE_ID?v=...`
   - The DATABASE_ID is the 32-character string

### 3. Configure in App
1. Go to Settings in the app
2. Find "Notion Integration" section
3. Enable the toggle
4. Paste your Integration Token
5. Paste your Database ID
6. Click "Save Changes"

### 4. Sync Notes
1. After saving settings, click "Sync with Notion"
2. The sync will:
   - **Push**: Upload all local notes that aren't already in Notion
   - **Pull**: Import new notes from Notion database

## Sync Results
After syncing, you'll see:
- Number of notes pushed to Notion
- Number of notes pulled from Notion

## Notes
- Notes are identified by their Notion ID to prevent duplicates
- HTML content is stripped when pushing to Notion
- Pulled notes will have source marked as "notion"
- Sync is manual - click the button whenever you want to sync
