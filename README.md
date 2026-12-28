# Study timer

A park-at-dusk study timer that runs off your Google Calendar.

**Live:** https://prajwalS-07.github.io/study-timer/

## Features
- Counts down the current calendar event automatically
- Splits sessions into focus and break blocks
- Expandable daily schedule that you can hide
- Beeps when a block changes
- Optional crickets and breeze

## Calendar format
Put the cycles in the event description:

    3x (20m study / 2m break) + 1x (20m study / 5m break)

Make the event as long as the total (91 minutes here). Events without this line run as one timer.

## Setup
The timer reads your calendar through a small Google Apps Script that runs as you.

1. At https://script.google.com, create a project and paste in this code:

```js
function doGet() {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date(from.getTime() + 2 * 86400000);
  const events = CalendarApp.getDefaultCalendar().getEvents(from, to)
    .filter(e => !e.isAllDayEvent() && e.getMyStatus() !== CalendarApp.GuestStatus.NO)
    .map(e => ({
      id: e.getId() + e.getStartTime().getTime(),
      title: e.getTitle() || 'Busy',
      desc: e.getDescription().replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]+>/g, ''),
      start: e.getStartTime().getTime(),
      end: e.getEndTime().getTime()
    }));
  return ContentService.createTextOutput(JSON.stringify(events))
    .setMimeType(ContentService.MimeType.JSON);
}
```

2. **Deploy > New deployment > Web app**. Execute as **Me**, access **Anyone**.
3. Authorise it, then copy the URL ending in `/exec`.
4. Open the timer, click **Connect** and paste the URL.

**Keep that URL private.** Anyone with it can read today's and tomorrow's events. Never commit it.

## Run locally
    python -m http.server 8000

Then open http://localhost:8000.

## Settings (`config.js`)
- `keyword`: show only titles containing this word (`''` shows all)

## Files
| File | Purpose |
|---|---|
| `index.html` | Page layout |
| `app.js` | Calendar sync and timer |
| `style.css` | Base styles |
| `park.css` | Park theme |
| `park.js` | Ambient sound |
| `config.js` | Your settings |

## Notes
- Keep the tab open. Click the page once after a reload to enable the beep.
- The schedule syncs every minute.