"use client";

export function RoleFilterSelect({ defaultValue }: { defaultValue: string }) {
  return (
    <select
      name="role"
      defaultValue={defaultValue}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className="rounded-full border border-line bg-surface px-4 py-2 text-[13px] outline-none focus:border-navy-3"
    >
      <option value="">All roles</option>
      <option value="CUSTOMER">Customers</option>
      <option value="PROVIDER">Providers</option>
      <option value="SUPPLIER">Suppliers</option>
      <option value="ADMIN">Admins</option>
    </select>
  );
}
