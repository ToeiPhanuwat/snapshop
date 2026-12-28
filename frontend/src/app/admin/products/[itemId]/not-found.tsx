import { BackToProducts } from "@/components/admin/BackToProducts";
import { EmptyList } from "@/components/admin/AdminTable";

export default function ProductNotFound() {
  return (
    <>
      <BackToProducts />
      <EmptyList text="ไม่พบสินค้านี้ รหัสสินค้าอาจไม่ถูกต้อง" />
    </>
  );
}
