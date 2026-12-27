import { useId } from "react";
import { mutedText } from "./productLook";

type Named = { code: string; name: string };

/** With a single name group there is nothing to merge it with: what the admin decides is the name the site shows. */
export function ShownNameChoice({
  ruleGroup,
  nameGroup,
  byRule,
  choose,
  disabled,
}: {
  ruleGroup: Named;
  nameGroup: Named;
  byRule: boolean;
  choose: (byRule: boolean) => void;
  disabled: boolean;
}) {
  const radioName = useId();
  const option = ({ name, code }: Named, kind: string, checked: boolean, value: boolean) => (
    <label className="flex cursor-pointer items-start gap-2 text-sm has-disabled:cursor-default">
      <input
        type="radio"
        name={radioName}
        checked={checked}
        onChange={() => choose(value)}
        disabled={disabled}
        className="mt-0.5 size-4 shrink-0 accent-orange-500"
      />
      <span className="min-w-0">
        {name}{" "}
        <span className={`text-xs ${mutedText}`}>
          {kind} {code}
        </span>
      </span>
    </label>
  );
  return (
    <fieldset className="space-y-1.5">
      <legend className={`mb-1.5 text-xs font-semibold ${mutedText}`}>ชื่อที่แสดงบนเว็บ</legend>
      {option(ruleGroup, "กลุ่มตามกฎ", byRule, true)}
      {option(nameGroup, "กลุ่มตามชื่อ", !byRule, false)}
      <p className={`text-xs ${mutedText}`}>ยืนยันด้วยชื่อกลุ่มตามกฎแล้วเปลี่ยนกลับไม่ได้</p>
    </fieldset>
  );
}
