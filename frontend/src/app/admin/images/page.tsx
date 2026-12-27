import { ImageUploader } from "@/components/admin/ImageUploader";
import { mutedText } from "@/components/admin/productLook";

export default function ImagesPage() {
  return (
    <>
      <div>
        <h1 className="text-lg font-semibold">นำเข้ารูปสินค้า</h1>
        <p className={`mt-1 text-sm ${mutedText}`}>อ่านรหัสสินค้าจากชื่อไฟล์ให้ ตรวจแล้วค่อยกดนำเข้า</p>
      </div>
      <ImageUploader />
    </>
  );
}
