# 🩸 Wounds & Status

Messages react when characters get hurt, poisoned, drugged, burned… plus hover cards on character names.

## What you see

| The AI says a character is… | Effect on that message |
|---|---|
| **light** | Blood specks behind their name |
| **wounded** | Name smeared red, a splatter behind the paragraph |
| **critical** | The message glows crimson, blood drips from its top edge, bigger splatters |
| **dead** | The message drains to grey, a ☠ pill with their name appears |

Afflictions (they stack with wounds): 🦴 broken bones (cracks), 🧪 poisoned (green drips and bubbles), 🤢 sick (queasy sway, sweat), 💊 drugged (double vision, sparkles), 🍷 drunk (wobble, "hic!"), 🔥 burned (scorch mark, embers), ❄️ frozen (frost crystals), 💫 unconscious and 🌙 asleep (z z z).

- The full effect appears on the message where it **starts**. Afterwards the name keeps a small icon until it ends.
- **Impact effects** (red flash and shake, a jolt for broken bones, a green pulse for poison…) play **only after a reply has finished streaming**, never mid-stream.
- **Hover a character's name** for a status card: an icon, their condition, affliction chips and a one-line note. Dead characters show *"This character is dead. ☠️"*.

## How it knows

The extension **automatically adds a short hidden instruction to the prompt** asking the AI to end each reply with:

```
<!--status
Aria | wounded | Drugged asleep in the east study | poisoned, drugged, asleep
Edric | fine | Calm, watching from the balcony | none
-->
```

SillyTavern never shows HTML comments, and the extension hides the half-written block while a reply streams. You can read or edit the instruction, or turn it off, in the settings. It costs a few dozen tokens per reply.

## Settings

**Extensions panel → 🩸 Wounds & Status**: on/off, the AI instruction toggle, effects on messages, impact effects, hover cards, and **preview buttons** for every wound and affliction. Previews only change what's on screen, never your chat.
