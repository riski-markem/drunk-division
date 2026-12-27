import { addCash, confirmDeleteCash, deleteCash, renderCash } from './cash.js';
import { addSizeRow, calcMargin, calcSize, clearPhoto, confirmDeleteProduct, delSizeRow, deleteProduct, onPhoto, openProductForm, renderStock, saveProduct, toggleSign } from './stock.js';
import { addToCart, calcTotals, changeQty, checkout, clearCart, pickSize, removeLine, renderCart, setMethod, setPay, setPrice, toggleCart } from './pos/cart.js';
import { backupData, chooseBackup, confirmReset, confirmRestore, openData, resetData, restoreData } from './data.js';
import { cancelLogin, changeAdmin, confirmChangeAdmin, initAuth, selectAdmin, submitLogin } from './admin.js';
import { $, closeModal } from './shared/ui.js';
import { confirmVoidSale, renderSales, toggleDay, voidSale } from './sales.js';
import { initInstall, installApp, registerWorker } from './pwa.js';
import { printReceipt, showReceipt } from './pos/receipt.js';
import { renderCatalog } from './pos/catalog.js';
import { renderHistory } from './reports/history.js';
import { sellBest, showTab } from './navigation.js';
import { runExport } from './reports/export.js';

const actions = {
  addCash, addSizeRow, addToCart, backupData, calcMargin,
  calcSize, calcTotals, cancelLogin, changeAdmin, changeQty,
  checkout, chooseBackup, clearCart, clearPhoto, closeModal,
  confirmChangeAdmin, confirmDeleteCash, confirmDeleteProduct, confirmReset, confirmRestore,
  confirmVoidSale, delSizeRow, deleteCash, deleteProduct, installApp,
  onPhoto, openData, openProductForm, pickSize, printReceipt,
  removeLine, renderCash, renderCatalog, renderHistory, renderSales,
  renderStock, resetData, restoreData, saveProduct, selectAdmin,
  sellBest, setMethod, setPay, setPrice, showReceipt,
  showTab, toggleCart, toggleDay, toggleSign, voidSale,
  exportExcel: () => runExport('excel'),
  exportPDF: () => runExport('pdf')
};

// Delegasi juga menangani elemen yang dibuat ulang saat render.
function handleAction(event) {
  const element = event.target.closest('[data-' + event.type + ']');
  if (!element || element.disabled) return;
  const name = element.dataset[event.type];
  if (!Object.hasOwn(actions, name)) return;
  const args = JSON.parse(element.dataset.args || '[]');
  if (element.hasAttribute('data-element')) args.push(element);
  if (element.hasAttribute('data-value')) args.push(element.value);
  actions[name](...args);
}

for (const type of ['click', 'input', 'change']) {
  document.addEventListener(type, handleAction);
}
$('loginForm').addEventListener('submit', submitLogin);
$('modal').addEventListener('click', event => {
  if (event.target === event.currentTarget) closeModal();
});

registerWorker();
initInstall();
setMethod('Cash');
renderCart();
initAuth();
