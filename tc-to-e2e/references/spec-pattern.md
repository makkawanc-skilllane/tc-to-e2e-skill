# รูปแบบ spec (1:1 กับชีต)

ตัวอย่างเต็มอยู่ที่ `assets/example.spec.ts`

## โครง

```
test('<TC-ID> <Test Title>')
  test.step('เงื่อนไขก่อนทดสอบ: <Precondition>')
  test.step('1. <Test Step 1 ตรงตัว>')
    test.step('ผลที่คาดหวัง 1: <Expected 1 ตรงตัว>')   ← assertion ของข้อนี้อยู่ตรงนี้
  test.step('2. <Test Step 2 ตรงตัว>')
    test.step('ผลที่คาดหวัง 2: …')
```

- เก็บข้อความ Step / Expected / Precondition / Test Data ของชีตเป็นค่าคงที่ใน spec **แบบตรงตัว** เพราะรายงานและแผงในคลิปจะแสดงข้อความนี้
- Test Step ที่ชีตไม่มี Expected ("—") ไม่ต้องมี step ย่อย และไม่ต้อง record
  (รายงานจะแสดงเป็น "บันทึก" เพราะ plan.json ระบุไว้)

## StepEvidence

```ts
const evidence = new StepEvidence(page, testInfo, { pre, data, source, notes })
const at = evidence.now()                         // ตอน Test Step เริ่ม
// …ทำตาม step แล้วอ่านค่าจากหน้าจอ…
await evidence.record(n, at, { step, expected, checks: [{ label, ok, got }] })
await expect(...)                                 // assert หลัง record เสมอ
```

- `got` คือ**ค่าที่หน้าจอแสดงจริง** ไม่ใช่ค่าที่คาดไว้ ตัวอย่างที่ถูกคือ `got: '3 วิชา'` ส่วน `got: 'ตรงตามที่คาด'` ใช้ไม่ได้
- 1 Expected มีได้หลาย check
- ถ้าต้องรอให้หน้าจอนิ่งก่อนจึงจะอ่านค่าได้ ให้ assert ก่อนใน `try` แล้ว record ทั้งใน `catch` และหลัง `try` จากนั้น throw error เดิมซ้ำ
- `StepEvidence` ทำงานเฉพาะตอนมี `E2E_VIDEO` และเขียน `evidence.json` กับ `step-N.png` ไว้ในโฟลเดอร์ผลของ test
- ถ้าเคส record ไม่ครบทุกข้อของชีต ให้ส่ง `total` (จำนวน Test Step ในชีต) ป้าย Step n/N ในคลิปจะได้นับถูก
- เคสที่อ่าน Test Data ทีละส่วน ให้ใช้ `evidence.extend({ testData, notes })`
- ใส่ `test.afterEach(({ page }, testInfo) => holdFinalFrame(page, testInfo))` ระดับไฟล์ทุก spec ที่ใช้ `StepEvidence`
  วิดีโอของ Playwright ช้ากว่าจอราว 1 วินาที และหยุดตอนปิด context ถ้าไม่มีบรรทัดนี้ คลิปจะจบก่อนผลของขั้นสุดท้ายขึ้นจอ
- helper ที่เปิดรายการแค่เพื่ออ่านแล้วปิด ให้เรียก `dwellOnOpenList(page)` ก่อนปิด ไม่งั้นรายการที่เปิดจะไม่ทันเข้าคลิป

## กรอบส้ม + slow step (คลิปที่คนดู)

ใช้ `assets/highlight.ts` ทุกคลิปต้องให้คนดูรู้ว่าทำอะไร และตรวจตรงไหน:

1. **ก่อนทุก action**: ใช้ `click(locator)` แทน `locator.click()` ทั้งใน spec และใน POM
   ส่วน hover / เลือก option / พิมพ์ ให้เรียก `highlightForVideo(locator)` ก่อน
2. **ก่อน record ทุก Expected**: `await focusOn(el1, el2, …)` ให้ครอบทุก element ที่ข้อนั้นตรวจ (ตัวแรกล้างกรอบเดิม
   ตัวถัดไปเพิ่มกรอบ) แล้วจึงเรียก `evidence.record(...)`
3. **slow step**: คลิปที่ส่งลูกค้าให้รันด้วย `E2E_SLOW_MO=500 E2E_HIGHLIGHT_MS=1500`
   (`clipUse` ใส่ slowMo ให้, `SLOW_FACTOR` ใช้คูณ `test.setTimeout` ของเคสที่ตั้ง timeout เอง)
   แถบขั้นตอนช้ากว่าภาพราว 1 วินาที ถ้ากรอบค้างแค่ 600 ms คลิปสั้นจะเห็นกรอบของ step 1 ใต้แถบ "เงื่อนไขก่อนทดสอบ"

`highlightForVideo` ไม่ทำอะไรถ้าไม่มี `E2E_VIDEO` และไม่ทำให้ test ตกถ้าวาดกรอบไม่ได้ (เช่น assert `.not.toBeVisible()`)

## กับดักที่เจอบ่อย

- **dialog**: ให้ตีกรอบที่กล่อง (`getByRole('dialog')` / Paper) ไม่ใช่ root ของ Modal ที่คลุมทั้งจอ
- **ตาราง**: ให้ตีกรอบแถวหัวกับแถวแรกพร้อมกัน ไม่ต้องครอบทั้งตาราง
- **toast**: อ่านและตีกรอบ toast ก่อนรอสิ่งอื่น ถ้ารออย่างอื่นก่อน toast สั้นจะหายไปก่อนได้อ่าน
- **คลิปขาวช่วงต้น**: ถ้าเคสค้นข้อมูลผ่าน API ก่อนเปิดหน้า ให้เปิดหน้าแรกใน `beforeEach` ก่อน
- **`count()` ทันทีหลังคลิกหรือเปลี่ยนหน้า**: ค่า 0 แปลว่ายังไม่ render เท่านั้น ให้ใช้ `waitFor` / `expect` ที่รอเอง
  ห้ามใช้เป็นหลักฐานว่า "ไม่มี"
- **เปลี่ยน locator ให้ "เสถียรขึ้น"**: ต้องเช็กว่ายังพาไป flow เดิม ปุ่มที่หน้าตาคล้ายกันอาจเป็นคนละฟีเจอร์
- **หน้า lazy route**: กดปุ่มย้อนกลับ ก่อนหน้าปลายทาง render เสร็จ อาจยังได้หน้าเดิมอยู่
  ให้รอ element ของหน้าปลายทางก่อนกด
- **dialog "มีการเปลี่ยนแปลงที่ยังไม่บันทึก"**: helper ที่สลับแท็บหรือออกจากหน้าต้องรับมือ dialog นี้ด้วย
- **ห้ามใช้ `networkidle`**: หน้าที่ poll หรือเปิด SSE จะไม่มีวันนิ่ง ให้ใช้ `domcontentloaded` แล้วรอ element จริง
- **env ที่กันการเขียน** (PUT/POST ตอบ 500 จาก guard): ให้ mock เฉพาะคำขอเขียนนั้น แล้วจด notes ว่ายืนยันเฉพาะการแสดงผล

## แท็บใหญ่ (หลายสิบ TC)

- เก็บข้อความชีตเป็นไฟล์ข้อมูล (`<feature>.cases.json` หรือ `.sheet.ts`) ที่ export จากชีต แทนการพิมพ์ใน spec ทีละเคส
  ถ้าจะแก้ข้อความ TC ให้แก้ในชีตก่อน แล้วค่อย export ใหม่ ห้ามแก้แค่ในไฟล์ข้อมูล
- step ที่ใช้ซ้ำหลายเคสให้แยกไว้ใน `<feature>-flow.shared.ts`
- `plan.json` ของรายงานสร้างจากไฟล์ข้อมูลชุดเดียวกัน จะได้ครบ 1:1 กับชีต
- แยก spec ตามช่วงของ flow (เช่น รายการ / รายละเอียด / บันทึก) จะได้รันทีละส่วนและต่อ session ก่อนแต่ละส่วน

## mock

- mock เฉพาะ state ที่ขึ้นกับเวลา หรือข้อมูลที่สร้างบน env ไม่ได้ โดยใช้ `page.route` (เฉพาะ API ของส่วนนั้น) + `page.clock`
- ใส่ `notes` ของเคสว่าผลนี้ยืนยันได้เฉพาะการแสดงผล
- ส่วนที่ต้องเทียบกับข้อมูลจริง (เช่นเทียบกับตารางที่ผู้ใช้ตั้งไว้) **ห้าม mock**

## precondition ทำไม่ได้

```ts
test.fixme(true, 'ไม่มีบัญชีที่มีห้องสอบในภาคเรียนนี้ — คำถาม BA ข้อ 12')
```

แล้วใส่เคสนั้นใน plan.json ด้วย `status: "Not Run"` (ไม่มีข้อมูลหรือบัญชี) หรือ `"Blocked"` (ฟีเจอร์ยังไม่พัฒนา)

## convention

ทำตาม `TC_TO_E2E.md` และคู่มือของโปรเจกต์ ถ้าไม่ได้ระบุไว้ ให้ใช้ค่าเริ่มต้นต่อไปนี้:
- POM ไม่มี assertion
- เลือก locator ตามลำดับ `getByTestId` → `getByRole` → `getByLabel` → `locator()`
- ห้ามใช้ `waitForTimeout`
- ห้ามฝังรหัสผ่านใน spec
