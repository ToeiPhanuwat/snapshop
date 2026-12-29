import { useId, type ReactNode } from "react";
import { formatDateTime, formatPrice, SHOP_TYPE_LABEL } from "@/lib/format";
import type { AdminProductDetail, GroupName, ImportedFile } from "@/types/api";
import { ProductDetailHeader } from "./ProductDetailHeader";
import { dividedRows, mutedText, panel, partHeading, pill, SHOP_TONE, TONE } from "./productLook";
import { GroupCode } from "./RuleGroupItems";

const UNKNOWN = "ไม่มีข้อมูล";

/** Everything stored about one item. Dates and prices are written here, on the server, as in the product list. */
export function ProductDetail({ detail }: { detail: AdminProductDetail }) {
  const { product, sales, shop, groups, feed, imports } = detail;
  return (
    <>
      <ProductDetailHeader product={product} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Sales price={product.price} sales={sales} importedAt={imports.latest.importedAt} />
        <Card title="ร้านค้า">
          <Facts>
            <Fact label="ชื่อร้าน">{product.shopName}</Fact>
            <Fact label="ประเภท">
              <span className={`${pill} ${TONE[SHOP_TONE[product.shopType]]}`}>{SHOP_TYPE_LABEL[product.shopType]}</span>
            </Fact>
            <Fact label="รหัสร้าน">{shop.shopId}</Fact>
            <Fact label="ลิงก์ affiliate">{shop.affiliateUrl ? <ShopeeLink url={shop.affiliateUrl} /> : UNKNOWN}</Fact>
            <Fact label="ลิงก์สินค้า">
              <ShopeeLink url={shop.productUrl} />
            </Fact>
          </Facts>
        </Card>
        <Card title="กลุ่ม">
          <Facts>
            <Fact label="คำค้น">{groups.keywordName}</Fact>
            <Fact label="กลุ่มตามชื่อ">
              <Group {...groups.nameGroup} />
            </Fact>
            <Fact label="กลุ่มตามกฎ">{groups.ruleGroup ? <Group {...groups.ruleGroup} /> : "ไม่มี"}</Fact>
            <Fact label={product.onUserSite ? "แสดงบนเว็บในกลุ่ม" : "กลุ่มที่จะใช้เมื่อขึ้นเว็บ"}>
              <Group {...groups.shownUnder} />
            </Fact>
          </Facts>
        </Card>
        <Feed feed={feed} />
      </div>
      <Card title="การนำเข้า">
        <Facts>
          <Fact label="พบล่าสุด">
            <Import {...imports.latest} />
          </Fact>
          <Fact label="พบครั้งแรก">
            <Import {...imports.first} />
          </Fact>
        </Facts>
      </Card>
      <PriceHistory detail={detail} />
    </>
  );
}

function Sales({ price, sales, importedAt }: { price: number | null; sales: AdminProductDetail["sales"]; importedAt: string }) {
  return (
    <Card title="ราคาและยอดขาย">
      <Facts>
        <Fact label="ราคา">
          <span className="font-bold">{formatPrice(price)}</span>
        </Fact>
        <Fact label="ยอดขาย">{sales.soldText ?? UNKNOWN}</Fact>
        <Fact label="อัตราค่าคอมมิชชัน">{sales.commissionRate === null ? UNKNOWN : `${count(sales.commissionRate)}%`}</Fact>
        <Fact label="ค่าคอมมิชชัน">{priceOrUnknown(sales.commissionAmount)}</Fact>
      </Facts>
      <Note>ยอดขายและค่าคอมมิชชันตามไฟล์วันที่ {formatDateTime(importedAt)}</Note>
    </Card>
  );
}

const WAITS_FOR = {
  EXTRAS: "รอรูป ประเภทร้าน stock และคะแนน",
  PRICE: "รอราคา รูป ประเภทร้าน stock และคะแนน",
};

/** Most items have nothing from the feed, so that is one line instead of a list of blanks. */
function Feed({ feed }: { feed: AdminProductDetail["feed"] }) {
  return (
    <Card title="ข้อมูลจาก feed">
      {feed.syncedAt ? (
        <Facts>
          <Fact label="ราคาเต็ม">{priceOrUnknown(feed.listPrice)}</Fact>
          <Fact label="stock">{feed.stock === null ? UNKNOWN : count(feed.stock)}</Fact>
          <Fact label="คะแนนสินค้า">{feed.itemRating ?? UNKNOWN}</Fact>
          <Fact label="คะแนนร้าน">{feed.shopRating ?? UNKNOWN}</Fact>
          <Fact label="ได้ข้อมูลเมื่อ">{formatDateTime(feed.syncedAt)}</Fact>
        </Facts>
      ) : (
        <p className="text-sm">ยังไม่มีข้อมูลจาก feed</p>
      )}
      {feed.need ? <Note>{WAITS_FOR[feed.need]}</Note> : null}
      {feed.missedInFileOf ? <Note>เช็คกับไฟล์ feed ที่โหลดเมื่อ {formatDateTime(feed.missedInFileOf)} แล้ว ไม่มีข้อมูลที่รอ</Note> : null}
    </Card>
  );
}

function PriceHistory({ detail: { product, priceSince, priceUntil, priceHistory } }: { detail: AdminProductDetail }) {
  const prices = [{ price: product.price, validFrom: priceSince, validTo: priceUntil }, ...priceHistory];
  return (
    <Card title="ประวัติราคา">
      <ol className={dividedRows}>
        {prices.map(({ price, validFrom, validTo }) => (
          <li key={validFrom} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm first:pt-0 last:pb-0">
            <span className={mutedText}>
              {formatDateTime(validFrom)} {validTo ? `ถึง ${formatDateTime(validTo)}` : "ถึงปัจจุบัน"}
            </span>
            <span className="font-bold">{formatPrice(price)}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

const count = (n: number) => n.toLocaleString("th-TH");
const priceOrUnknown = (price: number | null) => (price === null ? UNKNOWN : formatPrice(price));

function Card({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={`space-y-3 p-4 ${panel}`}>
      <h2 id={headingId} className={partHeading}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Facts({ children }: { children: ReactNode }) {
  return <dl className={`text-sm ${dividedRows}`}>{children}</dl>;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2 first:pt-0 last:pb-0">
      <dt className={`shrink-0 ${mutedText}`}>{label}</dt>
      <dd className="min-w-0 break-words text-right">{children}</dd>
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className={`text-xs leading-relaxed ${mutedText}`}>{children}</p>;
}

function Group({ code, name }: GroupName) {
  return (
    <>
      <GroupCode code={code} /> {name}
    </>
  );
}

function Import({ importedAt, fileName }: ImportedFile) {
  return (
    <>
      {formatDateTime(importedAt)} จาก <span className="break-all">{fileName}</span>
    </>
  );
}

function ShopeeLink({ url }: { url: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="break-all text-orange-400 hover:underline light:text-orange-700">
      {url.replace(/^https?:\/\//, "")}
    </a>
  );
}
