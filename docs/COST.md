# ต้นทุนเปิดใช้งานระบบ Snapshop

ราคาตรวจเมื่อ **2027-01-02** จากหน้าเว็บตามลิงก์ใน [แหล่งอ้างอิง](#แหล่งอ้างอิง) ราคาเปลี่ยนได้ ตรวจอีกครั้งก่อนสมัครใช้

## สรุป

เครื่องเดียว 4 GB รัน Docker Compose ทั้งระบบ (frontend, backend, PostgreSQL) พร้อมสำรองข้อมูลและโดเมน `.com`

| ผู้ให้บริการ | ต่อเดือน (บาท) | ต่อปีรวมโดเมน (บาท) | หมายเหตุ |
|---|---:|---:|---|
| AWS Lightsail | 954 | 11,829 | ค่า snapshot เป็นการสมมติ |
| DigitalOcean | 981 | 12,156 | ค่าสำรองคิดเป็น % ของค่าเครื่อง จึงคาดได้แน่นอน |
| Hetzner (สิงคโปร์) | 1,165 | 14,366 | อัตราค่าสำรองยังไม่ยืนยัน, transfer น้อยกว่ารายอื่น |

ยังไม่รวมภาษี ค่าธรรมเนียมแลกเงิน และค่าแรง (Hetzner ระบุว่าราคาไม่รวม VAT ส่วนรายอื่นยังไม่ได้ตรวจ)

## ระบบต้องใช้อะไร

| ส่วน | ขนาด | ที่มา |
|---|---|---|
| Docker image: backend / frontend | 588 MB / 330 MB | วัดจากเครื่อง dev |
| Docker image: `postgres:17-alpine` | ราว 400 MB | ขนาดโดยประมาณ |
| ฐานข้อมูล | 66 MB | volume `db-data` ของเครื่อง dev ณ วันตรวจ |
| ไฟล์ feed | ราว 4 GB ต่อครั้งที่โหลด เก็บ 6 ชม. | [DATA-FLOW.md](DATA-FLOW.md) |
| รูปสินค้าที่อัปโหลด | ไฟล์ละไม่เกิน 5 MB | [README.md](../README.md) ปริมาณรวมขึ้นกับการใช้จริง |
| RAM | 4 GB | **ประมาณการ ยังไม่ได้วัดตอนระบบรัน** |

ดิสก์ 80 GB ของแพ็กเกจ 4 GB พอสำหรับรายการข้างบน โดยรูปสินค้าเป็นส่วนเดียวที่โตขึ้นเรื่อย ๆ

## เครื่องเซิร์ฟเวอร์

ราคาต่อเดือนในสกุลเงินของผู้ให้บริการ

| ผู้ให้บริการ / แพ็กเกจ | สเปก | Transfer | ค่าเครื่อง | สำรองข้อมูล | รวม | รวมเป็นบาท/เดือน |
|---|---|---|---:|---:|---:|---:|
| DigitalOcean Basic 4 GB | 2 vCPU, 80 GB | 4,000 GiB | $24.00 | $4.80 (รายสัปดาห์ 20%) | $28.80 | 981 |
| AWS Lightsail 4 GB | 2 vCPU, 80 GB | 4 TB | $24.00 | $4.00 (80 GB × $0.05) | $28.00 | 954 |
| Hetzner CPX22 (สิงคโปร์) | 2 vCPU, 4 GB, 80 GB | 1 TB | €26.99 | €5.40 (สมมติ 20%) | €32.39 | 1,165 |

ถ้า 4 GB ไม่พอ (แพ็กเกจ 8 GB ดิสก์ 160 GB):

| ผู้ให้บริการ / แพ็กเกจ | vCPU | ค่าเครื่อง | รวมสำรองข้อมูล | บาท/เดือน | บาท/ปี (ไม่รวมโดเมน) |
|---|---:|---:|---:|---:|---:|
| DigitalOcean Basic 8 GB | 4 | $48.00 | $57.60 | 1,963 | 23,551 |
| AWS Lightsail 8 GB | 2 | $44.00 | $48.00 (snapshot สมมติ 80 GB) | 1,635 | 19,626 |
| Hetzner CPX32 (สิงคโปร์) | 4 | €49.49 | €59.39 (สมมติ 20%) | 2,137 | 25,645 |

## โดเมนและ HTTPS

| รายการ | ต่อปี | บาท/ปี |
|---|---:|---:|
| `.com` (Cloudflare Registrar, ราคาจดและต่ออายุเท่ากัน) | $11.17 | 381 |
| หรือ `.in.th` (THNIC) | ฿856 | 856 |
| ใบรับรอง HTTPS (Let's Encrypt) | ฟรี | 0 |

ถ้าใช้ `.in.th` แทน `.com` ให้บวกต่อปีเพิ่ม 475 บาท

## วิธีคิด

- อัตราแลกเปลี่ยน: 1 USD = 34.072413 บาท, 1 EUR = 35.985 บาท (คำนวณจาก USD/EUR 0.946846)
- ต่อปี = ต่อเดือน × 12 + โดเมน `.com`
- snapshot ของ Lightsail คิดตาม GB ที่เก็บจริง ตัวเลข 80 GB คือสมมติว่าเก็บรวมเท่าดิสก์ทั้งลูก ถ้าเก็บหลายชุดหรือข้อมูลน้อยกว่านี้ยอดจะต่างไป
- อัตราค่าสำรองของ Hetzner 20% ไม่พบในหน้าที่ตรวจ ต้องยืนยันก่อนใช้

## ยังไม่รวมและต้องทำก่อนเปิดจริง

- ค่าแรงพัฒนา ดูแลระบบ และเตรียมไฟล์ CSV (รวมค่าเครื่องมือ AI ถ้าใช้)
- ที่สำรองข้อมูลนอกผู้ให้บริการเดียวกัน
- การเปิดใช้จริงยังต้องมี reverse proxy ทำ HTTPS และปิดพอร์ต `5432` / `8080` จากภายนอก เพราะ `docker-compose.yml` ตอนนี้เปิดทั้งสองพอร์ต
- ยังไม่ได้ทดลอง build และรันบนเครื่อง 4 GB

## แหล่งอ้างอิง

- DigitalOcean: [ราคา Droplet](https://www.digitalocean.com/pricing/droplets), [ราคา Backup](https://docs.digitalocean.com/products/backups/details/pricing/)
- AWS Lightsail: [แพ็กเกจเครื่อง](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-bundles.html), [ราคารวม snapshot](https://aws.amazon.com/lightsail/pricing/)
- Hetzner: [ราคา Regular Performance](https://www.hetzner.com/cloud/regular-performance/), [เอกสาร Backup](https://docs.hetzner.com/cloud/servers/backups-snapshots/overview/)
- โดเมน: [ราคา Cloudflare Registrar (เว็บรวบรวมภายนอก ไม่ใช่ของ Cloudflare)](https://cfdomainpricing.com/), [THNIC .in.th](https://www.thnic.co.th/inth)
- HTTPS: [Let's Encrypt](https://letsencrypt.org/about/)
- อัตราแลกเปลี่ยน: [open.er-api.com](https://open.er-api.com/v6/latest/USD) (อัปเดต 2027-01-02)
