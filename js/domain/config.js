const ROLE_SUPER='super_admin';
const ROLE_KASIR='kasir';
const ACCOUNTS={'Super Admin':ROLE_SUPER,'Admin 1':ROLE_KASIR};
const TAB_ACCESS={
  home:[ROLE_SUPER],
  kasir:[ROLE_SUPER,ROLE_KASIR],
  stock:[ROLE_SUPER],
  sales:[ROLE_SUPER],
  cash:[ROLE_SUPER]
};
const TABS = Object.keys(TAB_ACCESS);
const LOW_STOCK = 5;

export { ACCOUNTS, ROLE_SUPER, TAB_ACCESS, TABS, LOW_STOCK };
