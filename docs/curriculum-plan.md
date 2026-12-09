# แนวทางหลักสูตรผู้เล่น UmaDnDBot (ร่างที่ 2)

สถานะ: ร่างหลังผ่านการวิจารณ์และตรวจโค้ดแล้ว ยังไม่เขียนเนื้อหาบทเรียน

หลักการ: เรียงตาม "ผู้เล่นต้องตัดสินใจเรื่องนี้เป็นครั้งแรกเมื่อไร" และ "ต้องรู้อะไรก่อน" เป้าหมายแรกคือผู้เล่นใหม่จบ 1 การแข่งด้วย `/run` + ยืนยัน โดยยังไม่ต้องใช้ Skill, Zone, Rush, Block หรือ Reroll

## ลำดับโมดูล

| # | โมดูล | เป้าหมาย | ต้องรู้ก่อน | ระบบ/คำสั่งที่สอน |
|---|---|---|---|---|
| 0 | เริ่มแข่งครั้งแรก | จบ 1 สนามได้ | - | Score, Lobby, ปุ่ม Join (เลือก Style เริ่มต้นแนะนำหนึ่งแบบ), ปุ่ม Start, `/game run`, ปุ่มยืนยัน, เลนมีผลเทิร์นถัดไป, หมดเวลาระบบควบคุมอัตโนมัติ (`auto_control_turn`), `/game unconfirmed` |
| 1 | ค่าสถานะและการเตรียมตัวก่อน Start | รู้ว่า Speed/Stamina/Power/Gut/Wit ทำอะไร และจัดค่าก่อนกด Start | 0 | Stat 5 ตัว (ยังไม่ลงสูตร), ดูค่าผ่าน `/profile_card` (`/game myinfo` ปิดอยู่), Snapshot ตอน Start (Stat/Aptitude/Skill/Zone ถูก snapshot) |
| 2 | ความถนัดและสไตล์ | เลือกสนามและสไตล์ให้ตรงกับตัวเอง | 1 | Aptitude อันดับ G–S, Style Front/Pace/Late/End, Turf/Dirt, ระยะ |
| 3 | อ่านผลหนึ่งเทิร์น | อ่านผล Run ได้: ผลเต๋า, โบนัส, Score ที่ได้, Stamina คงเหลือ | 2 | ภาพผล Run, ความหมายของ In Pack/Off Pack (ยังไม่ลงตาราง) |
| 4 | สนาม เส้นทาง Phase และความเร็ว | เข้าใจว่าเส้นทางและ Phase เปลี่ยนผลอย่างไร | 3 | Path 4 แบบ (ตรง/โค้ง/เนินขึ้น/เนินลง; เนินขึ้นลดความเร็ว 5% ครั้งเดียว "ต่อเทิร์นที่เจอ"), Phase 1–4, `current_max_speed`, Power, Track aptitude, ตารางเต๋า `/dice_table` (อ้างอิง In Pack ได้เมื่อจบบท 5) |
| 5 | Stamina, เลน, สภาพอากาศ, Draft, Fatigue | เลือกเลนโดยดูต้นทุน, รู้ว่า Stamina หมดแล้วเกิดอะไร | 4 | Stamina, ต้นทุนเลน (เทิร์น 1 ทุกเลนฐาน 100; ตั้งแต่เทิร์น 2 ฐาน 90–140), `/game lane`, เลนเปียกประกาศก่อนเลือกเลน (คูณ 0.5), แดดเพิ่มต้นทุน, In Pack (เลน ±1 และ Score ≤20), Draft (Stamina −10% เมื่อตามหลังในเลนเดียวกันและอยู่ In Pack range), Gut ลดต้นทุนเมื่ออยู่ In Pack, Fatigue (Stamina ไม่พอ ผลลด 70% Gut ไม่ลดโทษ) |
| 6 | Blocked, Rush, Block | รู้โทษการแซงในเลนเดียวกัน และใช้ Rush/Block | 5 | Blocked (10% ต่อคน − Power%, จำกัด 0–20%), Gut ให้ +3×Gut ต่อคนที่โดน Blocked (นับสูงสุด 2 คน), Rush (ใช้ได้ **1 ครั้งต่อการแข่ง** เพิ่ม Score = `current_max_speed` ปัดเป็นจำนวนเต็ม อย่างน้อย 1 เสีย STA 5%), Block (ใช้ได้ **1 ครั้งต่อเทิร์น** ถอยเข้า In Pack) |
| 7 | Reroll และ Wit Reroll | เข้าใจการทอยซ้ำและเมื่อไรควรใช้ | 3, 1 (Wit) | ปุ่ม Reroll (ปกติ 2 ครั้ง), Wit Reroll (2 ครั้ง, ใช้เมื่อผลเต๋าพื้นฐานต่ำกว่าเกณฑ์ Wit) การรับประกันผลดีกว่าเดิมตรวจที่ **คะแนนสุดท้ายหลังโทษ Blocked และ Stamina** |
| 8 | Skill | ใช้ Skill ได้ตรงเวลา | 4, 5 | `/game skill` (เมนูใช้สกิลระหว่างแข่ง), `/skill my_skill` (ดูสกิลที่ติดตั้ง), ติดตั้งสกิลลงช่อง 4 ช่องบนเว็บ (หน้า Skills), Wit, cooldown, เงื่อนไข, Mana, Passive ตรวจตอนเริ่มเทิร์น |
| 9 | Zone | ประกอบ Zone และใช้ครั้งเดียวต่อการแข่ง | 8 | Zone 5 แต้ม, แต่ละทางใช้ 1 แต้ม เลือกได้สูงสุด 3 ครั้งต่อทาง, **7 ทาง**: Flat (+20 โบนัสผลรวม), Add dkh (+1 ลูก/จำนวน), Cap floor (+3 ของพื้นและเพดานเต๋า), Self heal STA (+10%), Modify current speed (+1 ระดับ), Race speed (+2 เพดานความเร็ว), Reduce block penalty; ตั้ง Zone ในหน้า Profile/ค่าสถานะบนเว็บ, `/zone_preview` ดูตัวอย่างผลก่อนใช้ |
| 10 | วางแผนทั้งสนาม | ตัดสินใจเทิร์นต่อเทิร์นได้ | 0–9 | Strategy Guide, `/profile_card` |
| 11 | ประวัติและอันดับ | ดูผลย้อนหลังและอันดับของตัวเอง | 0 | ดูย้อนหลังบนเว็บ (หน้า Races / Replay), `/game roster` (รายชื่อในห้องปัจจุบัน) |
| A | ภาคผนวก: คำสั่งผู้เล่น | อ้างอิงทั้งหมด | - | `/game run`, `/game lane`, `/game skill`, `/game roster`, `/game unconfirmed`, `/game close` (เจ้าของห้องหรือ Admin), `/profile_card`, `/zone_preview`, `/dice_table`, `/skill my_skill` |
| B | ภาคผนวก: พจนานุกรมและสูตร | อ้างอิง | - | Dictionary, Formula Reference (แก้สูตรตาม Gut/Stamina ด้านล่าง) |

## Coverage map: ระบบ → โมดูล

| ระบบ | โมดูล |
|---|---|
| วงจรการแข่ง, Lobby, Start, Run, ยืนยัน, ควบคุมอัตโนมัติ | 0 |
| Stat, Snapshot | 1 |
| Aptitude, Style, Turf/Dirt, ระยะ | 2 |
| ผลเต๋า, โบนัส, Score ที่ได้, ภาพผล | 3 |
| เส้นทาง, Phase, ความเร็วปัจจุบัน, ตารางเต๋า | 4 |
| Stamina, เลน, สภาพอากาศ, In Pack ตามเลน, Draft, Fatigue, Gut ตอน In Pack | 5 |
| Blocked, Gut ตอนโดน Blocked, Rush, Block | 6 |
| Reroll, Wit Reroll | 7 |
| Skill, Mana, Passive | 8 |
| Zone | 9 |
| Strategy | 10 |
| Race History (ผลย้อนหลังของผู้เล่น) | 11 |
| Official/Practice และการตั้งค่า | ไม่สอนในหลักสูตรผู้เล่น |
| Gut (ผลจริง) | 3 (รู้ว่ามี), 4 (Phase 3–4 โบนัสฐาน 1×Gut), 5 (ลด Stamina ตอน In Pack), 6 (+3×Gut ต่อคนโดน Blocked สูงสุด 2 คน) |

## สูตร/กติกาที่ต้องแก้ในคู่มือเดิม

ตรวจจากโค้ดแล้ว (อ้างอิง [manager.py](../../UmaDnDBot/utils/game/manager.py), [zone_preset.py](../../UmaDnDBot/utils/zone/zone_preset.py), [race_dice.py](../../UmaDnDBot/utils/race/race_dice.py), [game_config.py](../../UmaDnDBot/utils/game_config.py)):

1. **Rush:** เพิ่ม Score = `current_max_speed` ไม่ใช่ 20 และใช้ได้ 1 ครั้งต่อการแข่ง (`used_rush`) → แก้ RACE_GUIDE และ trainingCourse
2. **Block:** ใช้ได้ 1 ครั้งต่อเทิร์น (`used_block` รีเซ็ตทุกเทิร์น) ร่างเดิมเขียนผิด
3. **Zone:** 7 ทาง รวม `reduce_block_penalty` ไม่ใช่ 5 หรือ 6 ทาง; `race_speed` +2 ตาม preset
4. **Wit Reroll:** การรับประกันใช้ `apply_wit_reroll_minimum` หลังโทษ Blocked และ Fatigue  แล้ว → คำอธิบายเดิม "รับประกันดีกว่า" ถูกต้องตามที่เขียนในบทเรียนนี้ แต่ audit เก่าที่ว่าไม่ถูกต้องล้าสมัย
5. **Gut:** Phase 1–2 ไม่มีผล; Phase 3–4 โบนัสฐาน `1×Gut` (ไม่ใช่ 2×Gut); Blocked +3×Gut ต่อคู่แข่ง (สูงสุด 2 คน); ไม่นับคู่แข่ง In Pack ในโบนัส
6. **Stamina ไม่พอ:** กลไกเดียวคือ Fatigue ลดผล 70% และ Gut ไม่ลดโทษ → ยกเลิกสูตร `25 − Gut` ใน RACE_GUIDE
7. **Path text เก่า:** `build_path_effect_text` ใน [race_tracks.py](../../UmaDnDBot/utils/race/race_tracks.py) ผิด ห้ามคัดลอก
8. **ตั้ง Official:** RACE_GUIDE เขียน `/game official` แต่ค้นโค้ดไม่พบคำสั่งนี้ วิธีจริงคือปุ่ม Settings ในล็อบบี้ (เจ้าของห้อง/Admin ก่อนเริ่ม) → เรื่องนี้เป็นงาน admin จึงไม่สอนผู้เล่น ลบออกจากคู่มือผู้เล่นได้
9. **Timing:** ยกเลิกแล้ว ไม่สอน

## คำสั่งที่ยืนยันจากโค้ดแล้ว (ตรวจรอบ 2)

เปิดใช้จริง (โหลดจาก `main.py` setup_hook, ไม่ถูก comment out):

| คำสั่ง | ประเภท | สิทธิ์ | ใช้ในบท |
|---|---|---|---|
| `/game run` | slash (GroupCog `game`) | ผู้เล่น | 0, 3 |
| `/game lane` | slash | ผู้เล่น | 5 |
| `/game skill` | slash (เปิดเมนูใช้สกิล) | ผู้เล่น | 8 |
| `/game roster` | slash | ผู้เล่น | 11 |
| `/game unconfirmed` | slash | ผู้เล่น | 0 |
| `/game close` | slash | เจ้าของห้องหรือ Admin | ภาคผนวก A |
| `/profile_card` | slash ระดับบนสุด | ผู้เล่น | 1, 10 |
| `/zone_preview` | slash ระดับบนสุด | ผู้เล่น | 9 |
| `/dice_table` | slash ระดับบนสุด (`cogs/general.py`) | ผู้เล่น | 4 |
| `/skill my_skill` | slash group `skill` (`cogs/skill.py`) | ผู้เล่น | 8 |
| `/game create`, `/game set_owner`, `/game legend_race`, `/game create_debut`, `/game create_training_track`, `/game refund` | slash | Admin เท่านั้น (เช็ก `administrator`) | ภาคผนวก C |
| `!game join_as_mob`, `!game skil_turn`, `!game test_bot_race` | prefix `!` | server admin | ภาคผนวก C |
| `!race_add`, `!race_auto`, `!race_roll`, `!race_remove` | prefix `!` | server admin | ภาคผนวก C |
| คำสั่ง `!...` ใน `cogs/admin.py` (เช่น `!set_stat`, `!grant_skill`, `!resetall`) | prefix `!` | bot admin | ภาคผนวก C |

ไม่มีในโค้ด (ห้ามสอน):
- `/game add_mob`, `/game add_rookies` (RACE_GUIDE เขียนไว้ แต่ไม่พบคำสั่งนี้)
- `/game official` (ตั้งผ่านปุ่ม Settings)

ปิดอยู่ (comment out) ห้ามสอนจนกว่าจะเปิด:
- `/game myinfo`, `/game info` (`cogs/game.py` ~1169–1190)
- `/set_name`, `/zone_manage`, `/zone_set` (`cogs/profile.py`)
- `/action` (`cogs/training.py`)
- `/skill check`, `/skill equip`, `/skill list`, `/skill info` (`cogs/skill.py`)

ข้อสังเกตเรื่องชื่อ:
- `/game` เป็น GroupCog ทุกคำสั่งในกลุ่มนี้ขึ้นต้นด้วย `/game`
- `/profile_card`, `/zone_preview`, `/dice_table` ไม่มี `/game` นำหน้า
- `/skill my_skill` เป็นกลุ่มของตัวเอง
- prefix ของบอทคือ `!` จึงคำสั่ง admin แบบ prefix ขึ้นต้นด้วย `!` ไม่ใช่ `/`
- ดนตรี `!music play`, `!music stop` อยู่นอกขอบเขตหลักสูตร

ยังไม่ชัดเจน (ต้องตรวจก่อนสอนบทที่เกี่ยวข้อง):
- หน้าเว็บที่ใช้ตั้ง Zone (บท 9): ยืนยันชื่อหน้าและขั้นตอน

## ช่องว่างที่ยังไม่มีในหลักสูตรเดิม
- สภาพอากาศ (เลนเปียก/แดด) → บท 5
- Legend Race และ preset, Mob/Rookie คู่แข่งบอท, Debut Race → ไม่สอนผู้เล่น (เป็นงานผู้ดูแล)
- ความเร็วปัจจุบันและ Power → บท 4

## ขั้นต่อไป
1. ยืนยันหน้าเว็บสำหรับติดตั้งสกิล (บท 8) และขั้นตอนตั้ง Zone ในหน้า Profile/ค่าสถานะ (บท 9)
2. ตัดสินใจเรื่องคำสั่งที่ปิดอยู่ (เปิดในโค้ดหรือเขียนบทโดยไม่พึ่งคำสั่งเหล่านี้)
3. รออนุมัติลำดับจากผู้ใช้ก่อนเขียนเนื้อหาบทเรียน
