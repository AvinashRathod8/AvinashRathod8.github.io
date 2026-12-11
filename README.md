# Avinash Rathod: portfolio

A static site with no build step and no dependencies.

| File | What's in it |
|---|---|
| `index.html` | All the text |
| `style.css` | Colours (top of the file), type and layout |
| `script.js` | 3D agent network, background network, agent demo, skills map, theme switch |
| `assets/` | Photo, favicon and link preview image |

## Run it locally

```
python -m http.server 8080
```

Then open http://localhost:8080.

## Keep the demo true

- The agent graph copies `build_graph()` in `Enterprise-IT-Support-Agentic-RAG-Copilot/app/rag/workflow.py`.

If that code changes, update `script.js` to match.

## Publish

**GitHub Pages:** push to a repo, then Settings, Pages, deploy from `main`, folder `/ (root)`.

**Vercel:** import the repo and choose the "Other" framework preset.
