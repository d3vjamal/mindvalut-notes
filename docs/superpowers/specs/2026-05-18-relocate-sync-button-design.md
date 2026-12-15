# Relocate Sync Button to Header

**Goal:** Remove the "Sync Notion" button from the sidebar and replace it with a spinning sync icon in the top-right header for better visibility and cleaner navigation.

## Architecture
- **State**: Add `isSyncing` state in `App.jsx`.
- **Logic**: Update `handleGetNotionNotes` to manage the `isSyncing` state (start/stop).
- **UI**: 
    - Remove the existing "Sync Notion" button from the `sidebar` component.
    - Add a new `RefreshCw` button to the header's right action group.
    - Apply `animate-spin` class to the icon when `isSyncing` is true.

## UI Details
- **Placement**: In the header, to the left of the "Toggle theme" button.
- **Component**: Use the existing `Button` component with `variant="ghost"` and `size="icon"`.
- **Accessibility**: Add `title="Sync with Notion"` and `aria-label="Sync with Notion"`.

## Verification Plan
1.  Verify the sidebar no longer contains the "Sync Notion" button.
2.  Verify a new refresh icon appears in the header.
3.  Click the header icon and verify it spins while the sync is active.
4.  Verify the sync still completes correctly.
