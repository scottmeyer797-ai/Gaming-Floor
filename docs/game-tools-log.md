# Game tools log

Tools looked at for the duel arena, and the verdict on each. Update it when a tool is tried or a verdict changes.
Video tools have their own log, `video-tools-log.md` (branch `claude/project-thread-k5sr5d`).

## Scott's PC (checked 2026-12-25, read-only)

Intel Core Ultra 5 226V, Intel Arc 130V graphics built into the processor (no NVIDIA card found), 15.7 GB RAM shared
with graphics, Windows 11 Home, 313 GB free. Blender and Unreal Engine not found.

## The game it has to fit

A web page played in the browser: 2D in Phaser (`duel-arena/`) and a 3D experiment in three.js (`duel-arena-3d/`).
Placeholder art first, anime art once combat is fun. No voice lines in the game.

## Checked 2026-12-25 (nothing installed or tried)

| Tool | Verdict | Cost and licence | Why |
|---|---|---|---|
| [Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) | Skip the pack | Free, MIT. Uses the Claude plan. | Supports web, Phaser and three.js. 49 agents, 75 skills, 18 hook scripts. The three directors ask for Opus, 16 others for Sonnet. |
| [Unreal Engine plugin](https://github.com/EpicGames/unreal-engine-skills-for-claude-code-plugin) | Skip | Plugin MIT. Engine royalty 5% above $1M per game. | Needs a running Unreal Editor. Current Unreal has no official browser export. Weak fit for this PC. |
| Blender MCP ([official](https://projects.blender.org/lab/blender_mcp), [community](https://github.com/ahujasid/mcp-for-blender)) | Later | Free. Community one is GPL 3+. | Useful when art moves past code-made models. |
| [NVIDIA Audio2Face-3D](https://github.com/NVIDIA/Audio2Face-3D) | Skip | SDK and UE plugin MIT, models under NVIDIA Open Model License. | Lip sync for voice lines, which the game has none of. Built for NVIDIA cards (the SDK lists a CPU fallback). |
| [ACE-Step 1.5](https://github.com/ace-step/ACE-Step-1.5) | Try when music is wanted | Free, MIT. Runs locally. | Lowest tier (6 GB or less) offloads to CPU; Intel XPU and CPU are listed as supported. Speed on this PC is unknown. |
| [SpannerCG](https://github.com/cloudspannerecosystem/spannercg) | Skip | Free code, MIT. Shared mode needs a paid Google Cloud Spanner instance. | Google's code map for coding agents, not a game tool. Aimed at teams with many repos; ours are small. |
| [Open-Higgsfield](https://github.com/Anil-matcha/Open-Generative-AI) (now Open-Generative-AI, unconfirmed) | Skip | App free, MIT. Most generation needs a paid Muapi.ai key. | AI image and video studio. Local video needs an NVIDIA or AMD card, which this PC lacks. |

## Notes for whoever tries one

- **Game Studios:** it is a project template, not a small add-on. Its hooks run shell scripts on session start, commits,
  pushes, file reads and writes. Read them before installing. Token use was not measured; agent and skill descriptions
  load into each session, so expect a standing cost. If one workflow looks useful, copy that skill alone.
- **Unreal:** also needs the `ModelContextProtocol` and `AllToolsets` plugins enabled in the editor.
- **Blender:** both servers let the model run any Python in Blender. The community one collects an anonymous usage
  record by default (`DISABLE_TELEMETRY=true` turns it off), has no authentication on its local port, and has an
  opt-in safe mode (`BLENDER_MCP_SAFE_MODE=1`); some of its asset services are paid. The official one needs Blender
  5.1+ (from third-party listings; blender.org could not be reached to confirm). Claude can also drive Blender with
  plain scripts and no MCP server.
- **ACE-Step:** use only the repo or its linked project page; the README warns of fake lookalike sites. The authors ask
  users to check output for originality and disclose AI use, which matters for posted videos. Download size not stated.
- **SpannerCG:** local mode runs Spanner Omni in Docker; the example gives it 4 CPUs at about 4 GB each, roughly all of
  this PC's memory. Whether Omni is free was not confirmed.
- **Open-Higgsfield:** several projects share the name (also [synvia-corp](https://github.com/synvia-corp/Open-Higgsfield),
  [TechBeme](https://github.com/TechBeme/open-higgsfield)); ask which the video meant before using one. Model licences
  can be stricter than the app's. The project says it has no content filters. Local image models (SD 1.5, SDXL) might
  run on this PC, slowly (untested).

## Engine libraries, second video (checked 2026-12-25, nothing installed)

The video named 5 of its 10 tools. It assumes Godot or a native engine; the game runs in the browser.

| Tool | Verdict | Licence | In a browser game |
|---|---|---|---|
| [Jolt Physics](https://github.com/jrouwe/JoltPhysics) | **Keep, later** | Free, MIT | [JoltPhysics.js](https://github.com/jrouwe/JoltPhysics.js) runs it in the browser. For ragdolls, debris, things knocked about. |
| [Recast Navigation](https://github.com/isaac-mason/recast-navigation-js) (browser port) | **Keep, later** | Free, MIT | Path finding and crowds, with a three.js package. Needed once there are bigger levels and many NPCs, not for a duel. |
| [Effekseer](https://github.com/effekseer/EffekseerForWebGL) (heard as "Effects Here", unconfirmed) | **Keep, later** | Free, MIT | Combat and magic effects; its web runtime works with three.js. |
| [Terrain3D](https://github.com/TokisanGames/Terrain3D) | Not kept | Free, MIT | Godot 4 only. Look again only if the game moves to Godot. |
| [Voxel Tools](https://github.com/Zylann/godot_voxel) | Not kept | Free, MIT | Godot 4 only. Same. |

- **Jolt:** real physics does not by itself make movement look like a big-budget game; that comes mostly from animation.
  The duel's hit rules are kept separate from graphics, so physics would be for looks.
- **For the 2D Phaser version:** none of these is needed; Phaser has its own particles.
