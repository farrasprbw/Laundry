import { useState, useEffect } from 'react';
import { Modal } from '../components/ui/Modal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { useAlert } from '../contexts/AlertContext';
import {
  useExpenses,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense
} from '../hooks/use-expenses';
import type { Expense } from '../types/api';
import { Button, Input, Select, SelectItem, Table, TableHeader, TableColumn, TableBody, TableRow, TableCell, Chip, Pagination, Tooltip, Textarea } from '@nextui-org/react';
import { TableSkeleton } from '../components/ui/TableSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { MoneyInput } from '../components/ui/MoneyInput';
import { formatMoneyInput, formatRupiah, parseMoneyInput } from '../lib/money';

const CATEGORIES = [
  { value: "detergent", label: "Deterjen & Perlengkapan", icon: "water_drop", color: "bg-primary-fixed-dim/30 text-on-primary-fixed-variant" },
  { value: "electricity", label: "Listrik", icon: "bolt", color: "bg-surface-container-highest text-on-surface" },
  { value: "water", label: "Air", icon: "water_damage", color: "bg-secondary-fixed/50 text-on-secondary-fixed-variant" },
  { value: "maintenance", label: "Perawatan", icon: "build", color: "bg-error-container/50 text-on-error-container" },
  { value: "rent", label: "Sewa", icon: "store", color: "bg-tertiary-fixed/50 text-on-tertiary-fixed-variant" },
  { value: "other", label: "Lainnya", icon: "receipt_long", color: "bg-surface-variant text-on-surface-variant" },
];

const getCategoryDisplay = (val: string) => {
  return CATEGORIES.find(c => c.value === val) || CATEGORIES[CATEGORIES.length - 1];
};

const formatCurrency = formatRupiah;

const formatDate = (dateStr: string) => {
  const d = new Date(dateStr);
  return {
    date: new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(d),
    time: new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
  };
};

const generateMonthOptions = () => {
  const options = [];
  const currentDate = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    const label = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d);
    const value = `${month}-${year}`;
    options.push({ label, value });
  }
  return options;
};

export function Expenses() {
  // Filters & Pagination
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [confirmState, setConfirmState] = useState<{ open: boolean, data: string | null }>({ open: false, data: null });
  const [selectedMonthYear, setSelectedMonthYear] = useState<string>("");
  const limit = 10;

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 500);
    return () => clearTimeout(handler);
  }, [search]);

  const [monthStr, yearStr] = selectedMonthYear ? selectedMonthYear.split("-") : [undefined, undefined];

  // API Hooks
  const { data: expensesData, isLoading } = useExpenses({
    page,
    limit,
    search: debouncedSearch,
    month: monthStr ? parseInt(monthStr, 10) : undefined,
    year: yearStr ? parseInt(yearStr, 10) : undefined,
  });

  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();
  const { showAlert } = useAlert();

  // Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [formData, setFormData] = useState({
    expenseDate: new Date().toISOString().split("T")[0],
    category: "detergent",
    amount: "",
    description: ""
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Actions Menu State
  const [_activeMenu, setActiveMenu] = useState<string | null>(null);

  const openAddModal = () => {
    setEditingExpense(null);
    setFormData({
      expenseDate: new Date().toISOString().split("T")[0],
      category: "detergent",
      amount: "",
      description: ""
    });
    setIsModalOpen(true);
  };

  const openEditModal = (expense: Expense) => {
    setEditingExpense(expense);
    setFormData({
      expenseDate: expense.expenseDate.split("T")[0],
      category: expense.category,
      amount: formatMoneyInput(expense.amount),
      description: expense.description || ""
    });
    setActiveMenu(null);
    setIsModalOpen(true);
  };

  const handleDelete = (id: string) => {
    setConfirmState({ open: true, data: id });
    setActiveMenu(null);
  };

  const onConfirmDelete = async () => {
    if (!confirmState.data) return;
    try {
      await deleteExpense.mutateAsync(confirmState.data);
      showAlert("Pengeluaran berhasil dihapus", "success");
      setConfirmState({ open: false, data: null });
    } catch (err) {
      console.error(err);
      showAlert("Gagal menghapus pengeluaran.", "danger");
    }
  };

  const handleSubmit = async () => {
    if (parseMoneyInput(formData.amount) <= 0 || !formData.expenseDate || !formData.category) return;

    setIsSubmitting(true);
    try {
      const payload = {
        category: formData.category,
        amount: parseMoneyInput(formData.amount),
        expenseDate: new Date(formData.expenseDate).toISOString(),
        description: formData.description || undefined
      };

      if (editingExpense) {
        await updateExpense.mutateAsync({ id: editingExpense.id, ...payload });
      } else {
        await createExpense.mutateAsync(payload);
      }
      showAlert(
        editingExpense
          ? "Pengeluaran berhasil diperbarui"
          : "Pengeluaran berhasil ditambahkan",
        "success",
      );
      setIsModalOpen(false);
    } catch (error) {
      console.error("Failed to save expense:", error);
      showAlert("Gagal menyimpan pengeluaran. Silakan coba lagi.", "danger");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setActiveMenu(null);
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const monthOptions = [{ label: "Semua Bulan", value: "" }, ...generateMonthOptions()];
  const expenses = expensesData?.data || [];
  const pagination = expensesData?.pagination;

  return (
    <div className="pt-24 pb-24 md:pt-24 md:pb-10 px-container-padding-mobile md:px-container-padding-desktop w-full flex-1">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h2 className="text-headline-lg font-headline-lg md:text-display-lg md:font-display-lg text-on-surface">Pengeluaran</h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Catat dan kelola biaya operasional laundry.</p>
        </div>
        <Button
          color="primary"
          onPress={openAddModal}
          className="w-full md:w-auto font-semibold px-6 py-7 rounded-xl shadow-sm text-label-md text-white"
          startContent={<span className="material-symbols-outlined">add</span>}
        >
          Tambah Pengeluaran
        </Button>
      </div>

      {/* Controls Toolbar */}
      <div className="bg-surface border border-outline-variant/30 shadow-[0_4px_20px_rgba(0,0,0,0.05)] rounded-2xl p-4 mb-6 flex flex-col lg:flex-row gap-4 items-center justify-between">
        {/* Search */}
        <Input
          className="w-full lg:w-96"
          placeholder="Cari pengeluaran berdasarkan deskripsi..."
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          startContent={<span className="material-symbols-outlined text-outline mr-1 text-[20px]">search</span>}
          variant="bordered"
        />
        {/* Filters */}
        <div className="flex w-full lg:w-auto gap-3">
          <Select
            aria-label="Filter Bulan"
            placeholder="Semua Bulan"
            selectedKeys={selectedMonthYear ? [selectedMonthYear] : []}
            onChange={(e) => {
              setSelectedMonthYear(e.target.value);
              setPage(1);
            }}
            className="w-full lg:w-48"
            variant="bordered"
            size="sm"
          >
            {monthOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </Select>
        </div>
      </div>

      {/* Data Table Card */}
      {/* Data Table Card */}
      <div className="bg-surface-container-lowest rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] border border-outline-variant/20 overflow-hidden flex flex-col p-6 relative min-h-[400px]">
        {isLoading ? (
          <div className="p-6">
            <TableSkeleton rows={6} columns={5} />
          </div>
        ) : expenses.length === 0 ? (
          <EmptyState
            icon="receipt_long"
            title="Tidak ada pengeluaran"
            description={search || selectedMonthYear ? "Coba sesuaikan pencarian atau filter Anda." : "Anda belum mencatat pengeluaran apapun."}
            actionLabel="Tambah Pengeluaran"
            onAction={openAddModal}
          />
        ) : (
          <>
            <div className="overflow-x-auto w-full">
              <Table aria-label="Tabel Pengeluaran" removeWrapper shadow="none" className="min-w-max w-full">
              <TableHeader>
                <TableColumn className="bg-surface-container-low text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">Tanggal</TableColumn>
                <TableColumn className="bg-surface-container-low text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">Kategori</TableColumn>
                <TableColumn className="bg-surface-container-low text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider hidden sm:table-cell">Deskripsi</TableColumn>
                <TableColumn className="bg-surface-container-low text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider text-right">Jumlah</TableColumn>
                <TableColumn className="bg-surface-container-low text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider text-right">Aksi</TableColumn>
              </TableHeader>
              <TableBody>
                {expenses.map((expense) => {
                  const { date, time } = formatDate(expense.expenseDate);
                  const catDisplay = getCategoryDisplay(expense.category);

                  return (
                    <TableRow key={expense.id} className="hover:bg-surface-container-lowest transition-colors group">
                      <TableCell className="whitespace-nowrap">
                        <div className="font-medium">{date}</div>
                        <div className="text-label-sm font-label-sm text-on-surface-variant mt-0.5">{time}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Chip
                          size="sm"
                          variant="flat"
                          color={
                            expense.category === 'detergent' ? 'primary' :
                              expense.category === 'electricity' ? 'default' :
                                expense.category === 'water' ? 'secondary' :
                                  expense.category === 'maintenance' ? 'danger' :
                                    expense.category === 'rent' ? 'warning' : 'default'
                          }
                          startContent={<span className="material-symbols-outlined text-[16px] mr-1">{catDisplay.icon}</span>}
                        >
                          {catDisplay.label}
                        </Chip>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-on-surface-variant max-w-xs truncate">
                        {expense.description || "-"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-medium text-error">
                        -{formatCurrency(expense.amount)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Tooltip content="Edit">
                            <Button
                              isIconOnly
                              size="sm"
                              variant="light"
                              onPress={() => openEditModal(expense)}
                              className="text-outline hover:text-primary"
                            >
                              <span className="material-symbols-outlined text-[20px]">edit</span>
                            </Button>
                          </Tooltip>
                          <Tooltip content="Hapus">
                            <Button
                              isIconOnly
                              size="sm"
                              variant="light"
                              onPress={() => handleDelete(expense.id)}
                              disabled={deleteExpense.isPending}
                              className="text-outline hover:text-error"
                            >
                              <span className={deleteExpense.isPending && deleteExpense.variables === expense.id ? "material-symbols-outlined animate-spin text-[20px]" : "material-symbols-outlined text-[20px]"}>
                                {deleteExpense.isPending && deleteExpense.variables === expense.id ? 'progress_activity' : 'delete'}
                              </span>
                            </Button>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
              </Table>
            </div>

            {/* Pagination Footer */}
            {pagination && pagination.totalPages > 1 && (
              <div className="bg-surface-container-low/30 border-t border-outline-variant/20 px-6 py-4 flex items-center justify-between text-label-sm font-label-sm text-on-surface-variant mt-4">
                <span>
                  Menampilkan {(page - 1) * limit + 1}–{Math.min(page * limit, pagination.total)} dari {pagination.total} data
                </span>
                <Pagination
                  total={pagination.totalPages}
                  page={page}
                  onChange={(newPage) => setPage(newPage)}
                  size="sm"
                  variant="flat"
                  color="primary"
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Add/Edit Expense Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => !isSubmitting && setIsModalOpen(false)}
        title={editingExpense ? "Edit Pengeluaran" : "Tambah Pengeluaran Baru"}
        onSubmit={handleSubmit}
        isLoading={isSubmitting}
        isSubmitDisabled={isSubmitting || parseMoneyInput(formData.amount) <= 0}
      >
        <div className="flex flex-col gap-4">
          <Input
            type="date"
            label="Tanggal *"
            value={formData.expenseDate}
            onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
            isRequired
            isDisabled={isSubmitting}
            variant="bordered"
          />

          <Select
            label="Kategori *"
            selectedKeys={formData.category ? [formData.category] : []}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            isDisabled={isSubmitting}
            variant="bordered"
          >
            {CATEGORIES.map(cat => (
              <SelectItem key={cat.value} value={cat.value}>
                {cat.label}
              </SelectItem>
            ))}
          </Select>

          <MoneyInput
            label="Jumlah (Rp) *"
            placeholder="0"
            isRequired
            isDisabled={isSubmitting}
            value={formData.amount}
            onValueChange={(formatted) =>
              setFormData({ ...formData, amount: formatted })
            }
            variant="bordered"
            startContent={
              <div className="pointer-events-none flex items-center">
                <span className="text-default-400 text-small">Rp</span>
              </div>
            }
          />

          <Textarea
            label="Deskripsi"
            placeholder="Masukkan detail pengeluaran"
            disabled={isSubmitting}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            variant="bordered"
          />
        </div>
      </Modal>

      <ConfirmModal
        isOpen={confirmState.open}
        onClose={() => setConfirmState({ open: false, data: null })}
        onConfirm={onConfirmDelete}
        title="Hapus Pengeluaran"
        message="Apakah Anda yakin ingin menghapus pengeluaran ini? Tindakan ini tidak dapat dibatalkan."
        confirmText="Hapus"
        cancelText="Batal"
      />
    </div>
  );
}
