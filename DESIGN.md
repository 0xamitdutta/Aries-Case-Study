# Signal Desk design notes

## Reference patterns

The supplied Webflow preview uses a newspaper inspired layout to make a busy news feed easy to scan:

- A centered masthead sits between small utility controls.
- News categories form a clear second navigation row.
- A rust colored breaking news band separates the header from the stories.
- The lead story gets the most space, with related stories grouped in a narrower rail and further down the page.
- Headlines use strong sans serif type; the masthead has a distinct display face.
- Category, publisher, author, and time appear as compact labels close to each story.
- Thin rules and a warm white background create the feeling of a printed page without heavy card chrome.

## How Signal Desk applies them

- The masthead and utility links anchor the top of the app, and a live ticker reuses the current search results.
- Topic chips keep search as the main action while adding quick category jumps.
- The first result receives a larger feature treatment; the other stories remain easy to scan in a two column grid.
- The saved briefing stays visible as a compact side rail on wide screens and moves below the feed on mobile.
- A restrained ink, paper, and rust palette distinguishes headings, live updates, and analysis actions.
- Publisher and time metadata stay attached to the headline, and each story keeps a direct link to its source.

The reference informs the layout and visual hierarchy. Signal Desk keeps its own name, article flow, analysis panel, and saved briefing.
