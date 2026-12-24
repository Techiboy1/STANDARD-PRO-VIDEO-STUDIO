# Complete User Guide — Standard Pro Video Studio

## 1. Studio kya hai?
Ye local, code-based video creation software hai. AI se animation ka code lo, Studio mein paste karo, video preview dekho aur MP4 nikalo. Video editing aur export aapke apne computer par hote hain. Internet sirf AI website istemal karne, initial setup aur GitHub updates check karne ke liye chahiye.

## 2. Studio kaise kholna hai?
Abhi source version chal raha hai. Developer setup mein Node.js/npm, FFmpeg aur FFprobe zaroori hain. Setup ke baad browser mein http://127.0.0.1:3000 khulta hai. Roz video banane ke liye terminal commands ki zarurat nahi. Windows one-click installer baad mein finalize hoga.

## 3. Upar ke modules
- New Projects: Nayi video banane ki jagah.
- Saved Projects: Pehle banaye hue drafts aur exported MP4.
- Updates & User Guide: Official update check, release notes aur ye guide.
- Light/Dark: Upar Standard Pro by Techi ke paas theme badalne ka button hai. Choice isi browser mein yaad rehti hai.

## 4. Nayi video ka project
New Projects select karo. Plus wala New Project button dabao. Video Title mein apni video ka naam likho. Ye naam folder aur editor mein use hota hai.

## 5. Animation style
2D: Flat drawings, text, charts, characters aur motion graphics.
3D-look (2.5D): Perspektive, layers, lighting aur camera movement se depth jaisi feel. Actual 3D mesh/360 degree object engine abhi included nahi.

## 6. Video quality aur ratio
- HD: landscape 1280 × 720.
- Full HD: landscape 1920 × 1080.
- 4K: landscape 3840 × 2160. Zyada processing aur RAM lagegi.
- 16:9: YouTube, landscape ads.
- 9:16: Shorts, Reels, WhatsApp Status.
- 1:1: Square post.
- 4:5: Portrait social post.
Studio selected ratio ke mutabiq resolution khud adjust karta hai. New Project dialog mein exact pixel resolution dikhti hai.

## 7. Duration aur FPS
Duration video ki total seconds hai, 1 se 600 seconds. FPS video ke frames per second hain. 24 FPS cinematic, 30 FPS standard smooth video, 60 FPS bohot smooth lekin heavy render. Pehle HD/24 FPS par test karna behtar hai. Settings complete hone par Create Project dabao.

## 8. AI se code kaise lena hai?
Code screen par Copy AI Prompt dabao. AI chat mein prompt paste karo aur apni video ka idea likho.
Misal: "15 second ki product explainer video, pehle title, phir product ki 3 khas baatein, aakhir mein contact."
AI ko exact settings aur duration ke mutabiq SceneDefinition code dena hoga. Sirf drawing aur scene logic. Unknown code jo files, network ya terminal commands chala raha ho, use approve mat karo.

## 9. Code paste aur advanced files
Scene Code box mein AI ka scene code paste karo. Agar pehle se placeholder code ho to Ctrl+A karke replacement paste karo. Show advanced files se project.config.ts aur subtitles.ts bhi edit kar sakte ho. Scene durations ka total project duration se match hona chahiye. Ek complete three-file JSON bundle bhi supported hai.

## 10. Audio kaise lagana hai?
New video silent hoti hai. Apni authorized WAV, MP3, M4A, AAC, FLAC ya OGG voiceover file hai to Import Audio select karo. 100 MB limit hai. Studio existing file use karta hai. Guided projects mein audio automatically configuration mein attach hoti hai. Purane manually coded projects mein advanced file reference chahiye ho sakta hai. Built-in generative AI voice/model abhi separate feature hai; current version imported audio ko preview aur export mein use karta hai.

## 11. Save Draft aur Save & Make Video
Save Draft se code validate ho kar project mein saved ho jata hai, bina preview run kiye. Save & Make Video se code save, check aur video editor ke liye tayyar hota hai. Naye ya badle code par Windows ka approval box aayega. Sirf code ko review karke trust ho to Yes karo. No karoge to draft saved rahega, execute nahi hoga. Ye confirmation aapki files aur PC ko unknown code se bachane ke liye hai.

## 12. Editor ka istemal
Editor mein preview, Play/Pause, timeline scrubber, start/previous/next frame, mute aur subtitle controls use karo. Video ka koi text ya scene badalna ho to Edit in Code dabao. Changes paste/edit karke phir Save & Make Video dabao. Approved code badalta hai to approval dobara chahiye.

## 13. Final video export
Editor ke neeche Download MP4 button dabao. Encoding Quality choose karo. Draft jaldi banta hai; Balanced aam use ke liye; High detailed final export ke liye. FPS verify karo aur Start Render dabao. Progress mein frames aur percentage dikhegi. PC busy ho sakta hai. Zarurat ho to Cancel dabao; ek waqt mein ek render allowed hai.

## 14. Download aur Saved Projects
Export complete hone par verified playable MP4 aur preview dikhega. Download MP4 dabao; browser file save karega aur Saved Projects module khul jayega. Saved Projects mein title search, Edit in Code, Editor aur MP4 download options hain. Draft ka matlab abhi final export nahi hua. Download last export purani exported file ko bhi use kar sakta hai; naye changes ka MP4 chahiye to dubara render karo.

## 15. Updates check
Updates & User Guide module mein Updates tab select karo. Check for updates dabao. Official GitHub release check hoga. Latest version available ho to release ka link milta hai. Release Notes tab naye features aur important changes batata hai. Installer aur signed automatic update process baad mein aayega. Abhi koi file apne aap install nahi hoti.

## 16. Error aaye to kya karna hai?
- Project not trusted ya approval pending: Code screen par ja kar review aur Save & Make Video karo.
- Invalid import/syntax: AI se error ke saath corrected code lo; existing source invalid save se replace nahi hota.
- Duration mismatch: Scenes ki durations project ki total duration ke barabar rakho.
- Render slow: HD, 24 FPS aur Draft settings par check karo.
- FFmpeg unavailable: Developer setup mein FFmpeg aur FFprobe install/path verify karna hoga.
- Audio import failed: Supported existing audio format aur size check karo.
- GitHub unavailable: Internet check karo aur update dobara check karo. Local video creation isse affect nahi honi chahiye.
- 4K performance: Kam RAM/CPU par pehle lower resolution test. 4K har PC par real-time preview guarantee nahi.
- Preview ke baad blank aaye to Code Editor mein current project config aur scene code review karo.

## 17. Files aur backup
Aapke original project code local projects folder mein, imported audio local assets folder mein aur MP4 output folder mein hoti hai. In teen folders ka backup rakho. GitHub par public software source hai, private videos ya projects nahi. Windows reinstall ya drive delete hone se pehle backup zaroor lo.

## 18. Security aur limitations
Studio apne PC ke liye hai; LAN/WAN par share ya port forward mat karo. Admin mode mein chalane ki zarurat nahi. Verified code review ka meaning hai approval us exact saved bundle ke liye hai; full hostile-code sandbox abhi nahi. Sirf trusted AI code aur authorized media use karo. True 3D, built-in AI voice generation, Windows installer aur signed automatic binary updates future milestones hain.
