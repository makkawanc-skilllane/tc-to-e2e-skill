---
name: tc-to-e2e
description: Turn manual test cases from a Google Sheet / Excel into Playwright E2E specs (1 TC = 1 test, sheet text verbatim), cross-checked against Figma frames, the ticket and the app's real code, then run them and deliver a 1:1 Step / Expected / Actual evidence report with 1920×1080 clips that have the step panel burned in under the picture and an orange box on every action and check, plus bug files, questions for the BA, and the results written back to the sheet. Use when the user gives a TC sheet/tab (often with a ticket key and Figma links) and asks to automate it, "เขียน automation จากชีต", "ทำ auto TC", "แปลง TC เป็น e2e", or to run TCs and send results with video.
---

# TC → E2E

แปลง TC จากชีตเป็น spec Playwright แบบ 1 TC = 1 test โดยเทียบกับ Figma, ตั๋ว และโค้ดจริง
จากนั้นรัน แล้วส่งรายงานหลักฐานที่เทียบ Step / Expected / Actual แบบ 1:1 พร้อมคลิป

## 0. โหลดค่าของโปรเจกต์

1. หา `TC_TO_E2E.md` ในโฟลเดอร์ e2e ของโปรเจกต์ (ที่มี `playwright.config.*`) หรือที่ root ของ repo
2. ถ้าไม่มี: คัดลอก `assets/TC_TO_E2E.template.md` ไปวางเป็น `TC_TO_E2E.md` แล้วเติมค่าเท่าที่อ่านได้จากโปรเจกต์
   (`playwright.config.*`, fixtures, โฟลเดอร์ POM, `AGENTS.md`/`CLAUDE.md`) ค่าที่เดาไม่ได้ให้ถามผู้ใช้
   **แสดงไฟล์ให้ผู้ใช้ยืนยันก่อนเริ่มงาน**
3. ถ้าโปรเจกต์ยังไม่มีโครงสร้าง e2e เลย (เพิ่งเริ่ม ยังไม่มี `tests/`, `shared/fixtures/`, POM ฯลฯ)
   ดู [references/project-structure.md](references/project-structure.md) เป็นแบบตั้งต้น แล้วค่อยเติมลง `TC_TO_E2E.md`
4. ค่าใน `TC_TO_E2E.md` และคู่มือของโปรเจกต์ชนะค่าเริ่มต้นในสกิลนี้เสมอ

## Input — ถามให้ครบก่อนเริ่ม

| ข้อมูล | ค่าเริ่มต้น |
|---|---|
| ลิงก์ชีต TC + ชื่อแท็บ (หรือไฟล์ .xlsx/.csv) | — (ต้องมี) |
| แถวที่เลือก | ตามคอลัมน์ automation ใน `TC_TO_E2E.md` |
| ตั๋ว | — |
| บทบาทผู้ใช้ | ดูจากชีต |
| env | env ที่ติ๊กค่าเริ่มต้นใน `TC_TO_E2E.md` |
| ที่ส่งผล (โฟลเดอร์ Drive / artifact / path ในเครื่อง) | ตาม `TC_TO_E2E.md` หัวข้อ "ส่งผล" |

## 1. อ่านก่อนลงมือ

- คู่มือที่ `TC_TO_E2E.md` ระบุ และ spec ตัวอย่างที่ทำครบแล้ว
- โค้ดหน้าจริงด้วย `git show <branch>:<path>` (ไม่ต้อง checkout): test id, ข้อความ i18n, API contract
  **ก่อน**เขียน locator หรือข้อความ
- เช็กว่า env รัน build ไหนอยู่ (merge แล้วไม่ได้แปลว่า deploy แล้ว) ก่อนเทียบโค้ดกับหน้าจอ
- ถ้าโปรเจกต์ยังไม่มี `step-evidence.ts` / `clip-use.ts` / `highlight.ts` ให้คัดลอกจาก `assets/` ไปวางตามที่ config ระบุ

## 2. Figma — ต้องดูก่อนเขียนเคส

รายละเอียด: [references/figma-crosscheck.md](references/figma-crosscheck.md)

- หา frame ที่ TC อ้างถึง ถ้าเปิด Figma ไม่ได้ ให้ขอ PNG จากผู้ใช้โดย**แนบลิงก์ frame เต็ม** แล้ว**หยุดรอ**
  ห้ามเดาจากชื่อ frame
- เทียบ 4 แหล่ง (ชีต ↔ ตั๋ว ↔ Figma ↔ โค้ด) แล้วจดเป็นตาราง **assert ตาม Expected ในชีตเสมอ**
  ถ้าแหล่งอื่นไม่ตรงกัน ให้ตั้งเป็นคำถาม ยังไม่ต้องเปิดบั๊ก

## 3. เขียน spec

รายละเอียดและตัวอย่าง: [references/spec-pattern.md](references/spec-pattern.md), `assets/example.spec.ts`

- 1 `test()` = 1 TC ชื่อ `"<TC-ID> <Test Title>"` · Precondition เป็น step แรก
- 1 `test.step` = 1 Test Step (ข้อความชีตตรงตัว) โดยข้างในมี 1 `test.step` ต่อ 1 Expected
- `StepEvidence.record(...)` **ก่อน** `expect` ทุกครั้ง
- **กรอบส้มก่อนทุก action** (click / hover / เลือก option ทั้งใน spec และ POM ใช้ `click()` จาก `highlight.ts`)
  และ**ก่อน record ทุก Expected** (`focusOn(...)` element ที่ตรวจ)
- ใส่ `test.afterEach(({ page }, testInfo) => holdFinalFrame(page, testInfo))` ระดับไฟล์
  ไม่งั้นคลิปจบก่อนผลของขั้นสุดท้ายขึ้นจอ
- assert ตามชีตตรงตัว ถ้าโค้ดทำต่างไปก็ปล่อยให้เคสตก แล้วจดเหตุผลไว้
- mock เฉพาะ state ที่ขึ้นกับเวลา, ข้อมูลที่สร้างไม่ได้ หรือ env ที่กันการเขียนไว้ แล้วจด notes ว่า "ยืนยันเฉพาะการแสดงผล"
- precondition ทำไม่ได้ให้ใช้ `test.fixme(true, '<เหตุผล>')`
- ทำตาม convention ใน `TC_TO_E2E.md` และต้องผ่าน lint + typecheck ก่อนรัน

## 4. รัน

- **ห้ามเปิด อ่าน หรือพิมพ์ค่าในไฟล์ `.env*`** ส่งค่าผ่านตัวแปรในคำสั่งรันเท่านั้น
- **login ครั้งเดียวต่อรอบ แล้วใช้ storage state ซ้ำ** ถ้า login ไม่ผ่านให้หยุดถามผู้ใช้ ห้ามลองซ้ำ (บัญชีอาจถูกล็อก
  และการ login ใหม่อาจเตะคนอื่นที่ใช้บัญชีเดียวกันออก)
- ถ้าต้อง refresh token ให้ทำครั้งเดียวก่อนรัน แล้วเขียน storage state ใหม่ **ห้าม refresh ใน `beforeEach`**
  เพราะ token หมุนแล้วไฟล์ state ที่ test ถัดไปโหลดจะใช้ไม่ได้
- ใช้คำสั่งรันจาก `TC_TO_E2E.md` และต้องเปิด `E2E_VIDEO=all` เพื่อให้ได้คลิปกับ evidence
  คลิปที่ส่งลูกค้าใส่ `E2E_SLOW_MO=500 E2E_HIGHLIGHT_MS=1500` ด้วย
- ก่อนรัน suite ใหญ่:
  - `df -h` ต้องว่างเกิน ~2 GB (ผลรันกับคลิปชุดละหลายร้อย MB ถ้าดิสก์เต็ม (`ENOSPC`) จะไม่ได้ `index.html`)
  - เช็กว่าเข้า env ได้ (VPN ถ้า config ระบุ)
  - ห้ามรัน Playwright หลายรอบพร้อมกันด้วยบัญชีเดียวกัน
  - suite ยาวให้แบ่งเป็นส่วน แล้วต่อ session ก่อนแต่ละส่วน
- ก่อนเชื่อผล ให้หา `ENETUNREACH` / `401` / `502` ใน error ถ้าเน็ตหลุดกลางรอบ ผลทั้งรอบใช้ไม่ได้

## 5. รายงานหลักฐาน + ตรวจคลิป

รายละเอียด: [references/evidence-report.md](references/evidence-report.md)

1. เขียน `plan.json` จากชีต ให้มีทุก TC ที่เลือกและทุก Test Step พร้อม `reason` ต่อเคส
2. รันคำสั่งต่อไปนี้จากโฟลเดอร์ e2e (ถ้าโปรเจกต์มีสคริปต์รายงานของตัวเอง ให้ใช้ของโปรเจกต์ตามที่ `TC_TO_E2E.md` ระบุ
   แต่ต้องเป็นแบบแผงอยู่**ใต้**ภาพ ไม่ใช่วางทับ):
   ```sh
   node <skill>/scripts/evidence-report.mjs --out <dir> --plan plan.json --heading … --env … --account … <test-results>
   node <skill>/scripts/evidence-report-per-tc.mjs <dir>
   ```
3. แก้ทุกคำเตือน ⚠️ ที่สคริปต์พิมพ์ออกมา
4. **ดึงเฟรมจากคลิปทุกเคสมาเปิดดูเอง** ต้องผ่านทุกข้อ ถ้าไม่ผ่านห้ามส่ง:
   - กว้าง 1920 และภาพหน้าจอยังสูงครบ 1080 โดยมีแผงอยู่ใต้ภาพ
   - แผงอ่านออก
   - เห็นกรอบส้มทั้งตอน action และตอนตรวจ
   - เฟรมท้ายเห็นผลของขั้นสุดท้าย และไม่ใช่หน้าขาว
5. ส่ง path ของ `.webm` ในเครื่องให้ผู้ใช้ดูก่อน แล้ว**รอผู้ใช้สั่ง**ก่อนเผยแพร่ อัปโหลด หรือเขียนลงชีต

## 6. ส่งผล: ชีต / Drive / ตั๋ว

รายละเอียด: [references/deliver-results.md](references/deliver-results.md)

- **ถามผู้ใช้ก่อนเขียนผลหรือลิงก์ลงชีต**
- Test Status ใช้ค่าจาก dropdown ของชีตตามตารางใน reference
- โค้ดทดสอบผิดเอง ห้ามลงเป็น FAILED ให้แก้แล้วรันซ้ำ
- อัปคลิปเฉพาะข้อที่ PASSED
  - ข้อที่ FAILED เพราะบั๊ก ไม่ต้องรันซ้ำและไม่ต้องอัปคลิป ให้เปิดบั๊ก, ลง FAILED และใส่เลขตั๋วเป็น hyperlink
  - อัปซ้ำให้แทนที่ไฟล์เดิม เพื่อให้ลิงก์ในชีตใช้ได้ต่อ
- ลิงก์ในชีตใช้สูตร `=HYPERLINK(...)` ผ่านเครื่องมือเขียนสูตร ถ้าเขียนเป็นค่า RAW จะกลายเป็นข้อความ
- ชีตที่ส่งลูกค้าห้ามมี pending / TBC ใน Step หรือ Expected ให้ย้ายไปไว้ที่ Notes
- คอมเมนต์ผลลงตั๋ว story ได้ แต่ให้อ้างเฉพาะ AC ที่ TC ครอบคลุมจริง ห้ามเดา
- ถ้า connector หลุด ให้ใช้ทางสำรองผ่านเบราว์เซอร์ตาม reference และตรวจผลที่เขียนทุกครั้ง

## 7. บั๊กและคำถาม

รายละเอียด: [references/bug-report.md](references/bug-report.md)

- แยก **ยังไม่พัฒนา** / **บั๊ก** / **ต้องถาม BA** / **แก้ TC** ออกจากกัน
- ก่อนสรุปว่าเป็นบั๊ก:
  - `count() === 0` ที่ไม่ได้รอ ไม่ใช่หลักฐาน
  - ทำซ้ำด้วย `waitFor` ก่อน
  - เช็ก build ของ env
- ถ้าตั๋วกับสิ่งที่ dev ทำไม่ตรงกัน ให้ถามผู้ใช้ก่อนเปิดตั๋วว่าจะ "ยึดตั๋ว" หรือ "ยึดตาม dev"
- ชื่อตั๋ว, priority และเกณฑ์ว่าเรื่องไหนเป็น bug หรือ improvement ให้ใช้ตาม `TC_TO_E2E.md`
- ไฟล์บั๊กต้องมีภาพเต็ม และภาพ crop ที่ตีกรอบแดงพร้อมเลข สร้างด้วย `scripts/annotate-bug-image.mjs`
  **ห้ามใช้ PIL เขียนข้อความไทย** เพราะสระและวรรณยุกต์จะกลายเป็นกล่อง
- คำถามถึง BA ให้ส่งไปที่และใช้ถ้อยคำตามที่ `TC_TO_E2E.md` กำหนด

## 8. ติด label ในการ์ด Jira (ทำอัตโนมัติ ไม่ต้องถาม)

ติด label ตาม `TC_TO_E2E.md` (หัวข้อ "บั๊กและคำถาม" → label ของการ์ดที่ใช้สกิลนี้ ค่าเริ่มต้น `tc-to-e2e`)
ให้ทุกการ์ดที่สกิลนี้ทำงานด้วยในรอบนั้น:

- ตั๋วที่ผู้ใช้ให้มาเป็น input และตั๋วที่ TC ในแท็บอ้างถึง (story / task)
- ตั๋วบั๊กหรือ improvement ที่สร้างหรืออัปเดตจากผลรันรอบนี้

วิธีทำ:

1. อ่าน `labels` เดิมของการ์ดก่อน (`getJiraIssue`) ถ้ามี label นี้อยู่แล้วให้ข้าม
2. เขียนกลับเป็น **label เดิม + label ใหม่** (`editJiraIssue` ด้วย `fields.labels`) — ฟิลด์นี้แทนที่ทั้งชุด
   ห้ามส่งแค่ label ใหม่ เพราะ label เดิมจะหาย
3. ไม่แตะฟิลด์อื่น (status, assignee, sprint, priority) และไม่ comment
4. การ์ดที่อยู่นอก site ที่ MCP เข้าได้ หรือไม่มีสิทธิ์แก้ ให้ข้ามแล้วบอกในสรุปท้ายงาน ห้ามลองช่องทางอื่นเอง

## ห้าม

- commit หรือ push จนกว่าผู้ใช้จะสั่ง
- แก้ `playwright.config.*` หรือไฟล์ที่ session อื่นแก้ค้างไว้โดยยังไม่ commit
- สร้างข้อมูลบน env โดยไม่ถามก่อน (ถ้าจำเป็นต้องสร้าง ให้ขึ้นต้นชื่อด้วย prefix ที่ config กำหนด)
  - การที่ผู้ใช้อนุญาตบน env หนึ่งใช้กับ env อื่นไม่ได้
  - ประโยคที่ลดขอบเขตงาน ไม่ใช่คำสั่งให้ทำงานใหม่
- กดปุ่มที่ส่งผลกับผู้ใช้จริง หรือย้อนกลับไม่ได้ (เผยแพร่, ประกาศผล, ส่งคำขอ) บน env ที่มีคนใช้อยู่ ถ้าจำเป็นต้องกดให้ mock
- ลบโฟลเดอร์ผลรันหรือรายงานที่ไม่ได้สร้างเองในรอบนี้ ถ้าดิสก์เต็มให้เสนอรายการแล้วรอผู้ใช้อนุญาต
- เปลี่ยน Expected ให้ตรงกับระบบ, ใส่ผลที่ดูด้วยตาเป็น pass, หรือตัดแถวของชีตออกเพราะไม่ได้รัน

## สรุปท้ายงาน

- ตาราง TC → Pass / Fail / Blocked / Not Run พร้อมเหตุผลสั้น ๆ
- path คลิป/รายงาน, รายการไฟล์ที่เพิ่ม/แก้, บั๊กและคำถามที่ตั้งไว้
- สิ่งที่เขียนลงชีต / Drive / ตั๋วแล้ว และสิ่งที่ยังรอคำสั่ง
- การ์ด Jira ที่ติด label แล้ว / ที่ข้ามพร้อมเหตุผล
- สิ่งที่ยังไม่ได้ทำ และสิ่งที่ยืนยันได้เฉพาะการแสดงผลเพราะใช้ mock
