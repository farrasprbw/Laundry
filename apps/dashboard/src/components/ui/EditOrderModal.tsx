import { useState, useEffect } from "react";
import { Modal } from "./Modal";
import { useAlert } from "../../contexts/AlertContext";
import { useCategories } from "../../hooks/use-categories";
import { useUpdateOrder } from "../../hooks/use-orders";
import { usePaymentMethods } from "../../hooks/use-payment-methods";
import type { Order } from "../../types/api";
import {
  Select,
  SelectItem,
  Input,
  RadioGroup,
  Radio,
  Textarea,
  Button,
} from "@nextui-org/react";
import { Trash2, Plus } from "lucide-react";
import {
  formatQuantity,
  isValidQuantity,
  parseQuantity,
  sanitizeQuantityInput,
} from "../../lib/quantity";
import {
  isLegacyUnpaidMethod,
  selectablePaymentMethods,
} from "../../lib/payment-method";
import { MoneyInput } from "./MoneyInput";
import {
  formatMoneyAmount,
  formatMoneyInput,
  parseMoneyInput,
} from "../../lib/money";
import { normalizeUnitDisplay } from "../../lib/unit";

interface EditOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
}

export function EditOrderModal({
  isOpen,
  onClose,
  order,
}: EditOrderModalProps) {
  const [items, setItems] = useState<{ categoryId: string; quantity: string }[]>([]);
  const [notes, setNotes] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"UNPAID" | "PAID">(
    "UNPAID",
  );
  const [parfume, setParfume] = useState("");
  const [discount, setDiscount] = useState("");

  const { showAlert } = useAlert();

  const { data: categoriesData, isLoading: isLoadingCategories } = useCategories();

  const { data: paymentMethodsData, isLoading: isLoadingPM } =
    usePaymentMethods();

  const updateOrder = useUpdateOrder();

  useEffect(() => {
    if (isOpen && order) {
      if (order.items && order.items.length > 0) {
        setItems(
          order.items.map((i) => ({
            categoryId: i.categoryId,
            quantity: formatQuantity(i.quantity),
          }))
        );
      } else {
        setItems([{ categoryId: "", quantity: "" }]);
      }
      setNotes(order.notes || "");
      // Legacy unpaid orders may still point at the "Belum Bayar"
      // pseudo-method; show no method instead and clear it on save.
      setPaymentMethodId(
        order.paymentStatus === "PAID" &&
          !isLegacyUnpaidMethod(order.paymentMethod)
          ? order.paymentMethodId || ""
          : ""
      );
      setPaymentStatus(order.paymentStatus || "UNPAID");
      setParfume(order.parfume || "");
      setDiscount(order.discount ? formatMoneyInput(order.discount) : "");
    }
  }, [isOpen, order]);

  const categories = categoriesData || [];
  const paymentMethods = (() => {
    const selectable = selectablePaymentMethods(paymentMethodsData || []);
    // Keep a legitimately selected real method visible even if it has
    // since been deactivated, so the current value is not hidden.
    const selected = (paymentMethodsData || []).find(
      (pm) =>
        pm.id === paymentMethodId &&
        !isLegacyUnpaidMethod(pm) &&
        !selectable.some((s) => s.id === pm.id)
    );
    return selected ? [...selectable, selected] : selectable;
  })();

  const subtotal = items.reduce((acc, item) => {
    const category = categories.find((c) => c.id === item.categoryId);
    if (category && item.quantity) {
      return acc + category.pricePerUnit * (parseQuantity(item.quantity) ?? 0);
    }
    return acc;
  }, 0);
  
  const currentDiscount = parseMoneyInput(discount);
  const totalPrice = Math.max(0, subtotal - currentDiscount);

  const minQuantityOf = (categoryId: string) =>
    categories.find((c) => c.id === categoryId)?.minQuantity ?? 0;
  const itemBelowMinimum = (i: { categoryId: string; quantity: string }) => {
    const min = minQuantityOf(i.categoryId);
    const qty = parseQuantity(i.quantity);
    return min > 0 && qty !== null && qty < min;
  };
  const belowMinimumItem = items.find(itemBelowMinimum);

  const isFormIncomplete =
    items.some((i) => !i.categoryId || !isValidQuantity(i.quantity)) ||
    items.some(itemBelowMinimum) ||
    (paymentStatus === "PAID" && !paymentMethodId) ||
    !paymentStatus;

  const handleSubmit = () => {
    if (belowMinimumItem) {
      const category = categories.find(
        (c) => c.id === belowMinimumItem.categoryId,
      );
      showAlert(
        `${category?.name ?? "Layanan"} minimal ${formatQuantity(minQuantityOf(belowMinimumItem.categoryId))} ${normalizeUnitDisplay(category?.unit ?? "")}.`,
        "warning",
      );
      return;
    }
    if (!order || isFormIncomplete) {
      showAlert(
        "Mohon lengkapi data wajib (Layanan, Jumlah, Status Pembayaran, dan Metode Pembayaran jika lunas) dengan benar.",
        "warning"
      );
      return;
    }

    updateOrder.mutate(
      {
        id: order.id,
        items: items.map(i => ({ categoryId: i.categoryId, quantity: parseQuantity(i.quantity) ?? 0 })),
        notes: notes || undefined,
        paymentMethodId:
          paymentStatus === "PAID" ? paymentMethodId || null : null,
        paymentStatus,
        discount: currentDiscount,
        parfume: parfume || undefined,
      },
      {
        onSuccess: () => {
          showAlert("Pesanan berhasil diperbarui!", "success");
          onClose();
        },
        onError: (error: unknown) => {
          const err = error as { message?: string };
          showAlert(err?.message || "Gagal memperbarui pesanan", "danger");
        },
      },
    );
  };

  const addItem = () => {
    setItems([...items, { categoryId: "", quantity: "" }]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: "categoryId" | "quantity", value: string) => {
    const newItems = [...items];
    newItems[index][field] = value;
    // Choosing a service with a minimum starts the quantity at that
    // minimum when the current quantity is empty or below it.
    if (field === "categoryId") {
      const min = minQuantityOf(value);
      const qty = parseQuantity(newItems[index].quantity);
      if (min > 0 && (qty === null || qty < min)) {
        newItems[index].quantity = formatQuantity(min);
      }
    }
    setItems(newItems);
  };

  if (!order) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Ubah Pesanan ${order.invoiceNumber}`}
      onSubmit={handleSubmit}
      submitText="Simpan Perubahan"
      isSubmitDisabled={isFormIncomplete || updateOrder.isPending}
      isLoading={updateOrder.isPending}
    >
      <div className="flex flex-col gap-4">
        {/* Read-only customer info */}
        <Input
          label="Pelanggan"
          value={order.customer?.name || "-"}
          isReadOnly
          variant="flat"
        />

        <div className="flex flex-col gap-2">
          {items.map((item, index) => {
            const selectedCategory = categories.find((c) => c.id === item.categoryId);
            const minQuantity = selectedCategory?.minQuantity ?? 0;
            const parsedQuantity = parseQuantity(item.quantity);
            const belowMinimum =
              minQuantity > 0 &&
              parsedQuantity !== null &&
              parsedQuantity < minQuantity;
            return (
              <div key={index} className="flex gap-2 items-start">
                <Select
                  label="Layanan"
                  placeholder="Pilih layanan..."
                  selectedKeys={item.categoryId ? [item.categoryId] : []}
                  onChange={(e) => updateItem(index, "categoryId", e.target.value)}
                  isLoading={isLoadingCategories}
                  variant="bordered"
                  className="flex-1"
                >
                  {categories.map((c) => (
                    <SelectItem
                      key={c.id}
                      value={c.id}
                      textValue={`${c.name} (Rp ${formatMoneyAmount(c.pricePerUnit)}/${normalizeUnitDisplay(c.unit)})`}
                    >
                      {c.name} (Rp {formatMoneyAmount(c.pricePerUnit)}/{normalizeUnitDisplay(c.unit)})
                    </SelectItem>
                  ))}
                </Select>

                <Input
                  type="text"
                  inputMode="decimal"
                  label={`Jumlah ${selectedCategory ? `(${normalizeUnitDisplay(selectedCategory.unit)})` : ""}`}
                  placeholder="0"
                  value={item.quantity}
                  onChange={(e) =>
                    updateItem(
                      index,
                      "quantity",
                      sanitizeQuantityInput(e.target.value),
                    )
                  }
                  variant="bordered"
                  isInvalid={belowMinimum}
                  errorMessage={
                    belowMinimum
                      ? `Minimal ${formatQuantity(minQuantity)} ${normalizeUnitDisplay(selectedCategory?.unit ?? "")}`
                      : undefined
                  }
                  description={
                    !belowMinimum && minQuantity > 0
                      ? `Minimal ${formatQuantity(minQuantity)} ${normalizeUnitDisplay(selectedCategory?.unit ?? "")}`
                      : undefined
                  }
                  className="w-32"
                />

                {items.length > 1 && (
                  <Button
                    isIconOnly
                    color="danger"
                    variant="light"
                    onPress={() => removeItem(index)}
                    className="mt-2"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            );
          })}
          
          <Button 
            variant="light" 
            color="primary" 
            onPress={addItem}
            startContent={<Plus className="w-4 h-4" />}
            className="self-start"
          >
            Tambah Layanan
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <MoneyInput
            label="Diskon (Rp)"
            placeholder="0"
            value={discount}
            onValueChange={(formatted) => setDiscount(formatted)}
            variant="bordered"
            startContent={
              <span className="text-default-400 text-small">Rp</span>
            }
          />

          <Input
            type="text"
            label="Total Harga Baru"
            value={formatMoneyAmount(totalPrice)}
            isReadOnly
            startContent={
              <div className="pointer-events-none flex items-center">
                <span className="text-default-400 text-small">Rp</span>
              </div>
            }
            variant="flat"
            className="font-bold"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="flex flex-col gap-1.5 pl-1">
            <RadioGroup
              label="Status Pembayaran"
              value={paymentStatus}
              onValueChange={(val) => {
                const nextStatus = val as "UNPAID" | "PAID";
                setPaymentStatus(nextStatus);
                if (nextStatus === "UNPAID") setPaymentMethodId("");
              }}
              orientation="horizontal"
              classNames={{
                label: "text-small text-default-500",
              }}
            >
              <Radio value="UNPAID">Belum Lunas</Radio>
              <Radio value="PAID">Lunas</Radio>
            </RadioGroup>
          </div>

          <Select
            label="Metode Pembayaran"
            placeholder={
              paymentStatus === "PAID"
                ? "Pilih Metode"
                : "Tidak perlu — belum lunas"
            }
            description={
              paymentStatus === "PAID"
                ? "Wajib dipilih karena pesanan lunas"
                : "Pilih Lunas dulu jika sudah dibayar"
            }
            selectedKeys={
              paymentStatus === "PAID" && paymentMethodId
                ? [paymentMethodId]
                : []
            }
            onChange={(e) => setPaymentMethodId(e.target.value)}
            isLoading={isLoadingPM}
            isDisabled={paymentStatus !== "PAID"}
            isRequired={paymentStatus === "PAID"}
            variant="bordered"
          >
            {paymentMethods.map((pm) => (
              <SelectItem key={pm.id} value={pm.id} textValue={pm.name}>
                {pm.isActive ? pm.name : `${pm.name} (tidak aktif)`}
              </SelectItem>
            ))}
          </Select>
        </div>

        <Input
          type="text"
          label="Parfum (Opsional)"
          placeholder="Contoh: Lavender, Rose, Ocean Fresh..."
          value={parfume}
          onChange={(e) => setParfume(e.target.value)}
          variant="bordered"
        />

        <Textarea
          label="Catatan (Opsional)"
          placeholder="Tambahkan catatan khusus untuk pesanan ini..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          variant="bordered"
        />
      </div>
    </Modal>
  );
}
