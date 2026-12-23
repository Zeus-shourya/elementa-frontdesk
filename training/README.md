# Front desk training video

`out/Elementa_Front_Desk_Training.mp4` (12:57, 1080p, Hinglish voice + captions), `chapters.txt`, `.srt`.
Needs the local preview on port 4671 and Chrome. Recorded in a separate browser with sample guests, never real data.

1. `lesson.py`: chapters, lines, what is highlighted. Edit this when a screen changes.
2. `py -X utf8 voice.py` (Swara voice, cached per line) and `py -X utf8 capture.py` (screens); `py sheet.py` to check them.
3. `py -X utf8 render.py [chapter numbers]`, then `py -X utf8 finish.py`.
