import { useState, useEffect, useRef } from "react";
import { Modal } from "./Modal";
import { useAlert } from "../../contexts/AlertContext";
import { useCustomers, useCreateCustomer } from "../../hooks/use-customers";
import { useCategories } from "../../hooks/use-categories";
import { useCreateOrder } from "../../hooks/use-orders";
import { usePaymentMethods } from "../../hooks/use-payment-methods";
import {
  Select,
  SelectItem,
  Input,
  RadioGroup,
  Radio,
  Textarea,
  Button,
  Autocomplete,
  AutocompleteItem,
  Checkbox,
} from "@nextui-org/react";
import { Trash2, Plus, Minus, Percent } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  formatQuantity,
  isValidQuantity,
  parseQuantity,
  sanitizeQuantityInput,
} from "../../lib/quantity";
import { selectablePaymentMethods } from "../../lib/payment-method";
import { formatMoneyAmount, formatRupiah } from "../../lib/money";
import { normalizeUnitDisplay } from "../../lib/unit";

interface AddOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AddOrderModal({ isOpen, onClose }: AddOrderModalProps) {
  const [customerId, setCustomerId] = useState("");
  const [items, setItems] = useState<
    { categoryId: string; quantity: string }[]
  >([{ categoryId: "", quantity: "" }]);
  const [notes, setNotes] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"UNPAID" | "PAID">(
    "UNPAID",
  );
  const [parfume, setParfume] = useState("");
  const [promotionId, setPromotionId] = useState("");
  const [usePoints, setUsePoints] = useState(false);
  
  const { showAlert } = useAlert();

  const [customerSearch, setCustomerSearch] = useState("");
  const [customerPage, setCustomerPage] = useState(1);
  const [customersList, setCustomersList] = useState<any[]>([]);
  const [isAutocompleteOpen, setIsAutocompleteOpen] = useState(false);
  const scrollerRef = useRef<HTMLElement>(null);

  const {
    data: customersData,
    isLoading: isLoadingCustomers,
    refetch: refetchCustomers,
  } = useCustomers({ 
    search: customerSearch.length >= 3 ? customerSearch : "", 
    page: customerPage, 
    limit: 10 
  });

  const {
    data: categoriesData,
    isLoading: isLoadingCategories,
    refetch: refetchCategories,
  } = useCategories();
  const {
    data: paymentMethodsData,
    isLoading: isLoadingPM,
    refetch: refetchPM,
  } = usePaymentMethods();

  const { data: promotionsData, refetch: refetchPromos } = useQuery({
    queryKey: ["promotions"],
    queryFn: async () => {
      const res = await apiClient.get("/promotions");
      return res.data;
    },
  });

  const createOrder = useCreateOrder();
  const createCustomer = useCreateCustomer();

  // Quick New Customer State
  const [showNewCustModal, setShowNewCustModal] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [newCustAddress, setNewCustAddress] = useState("");

  useEffect(() => {
    if (isOpen) {
      refetchCustomers();
      refetchCategories();
      refetchPM();
      refetchPromos();
    } else {
      // reset when closed
      setCustomerSearch("");
      setCustomerPage(1);
      setCustomerId("");
      setItems([{ categoryId: "", quantity: "" }]);
      setNotes("");
      setPaymentMethodId("");
      setPaymentStatus("UNPAID");
      setParfume("");
      setPromotionId("");
      setUsePoints(false);
      setShowNewCustModal(false);
      setNewCustName("");
      setNewCustPhone("");
      setNewCustAddress("");
    }
  }, [isOpen, refetchCustomers, refetchCategories, refetchPM, refetchPromos]);

  const handleQuickCreateCustomer = () => {
    if (!newCustName.trim()) {
      showAlert("Nama pelanggan wajib diisi", "warning");
      return;
    }
    let formattedPhone = newCustPhone.trim().replace(/\D/g, "");
    if (!formattedPhone) {
      showAlert("Nomor telepon wajib diisi", "warning");
      return;
    }
    if (formattedPhone.startsWith("0")) {
      formattedPhone = "62" + formattedPhone.slice(1);
    }

    createCustomer.mutate(
      {
        name: newCustName.trim(),
        phone: formattedPhone,
        address: newCustAddress.trim() || undefined,
      },
      {
        onSuccess: (newCust) => {
          showAlert("Pelanggan berhasil ditambahkan!", "success");
          setCustomersList((prev) => [newCust, ...prev]);
          setCustomerId(newCust.id);
          setShowNewCustModal(false);
          setNewCustName("");
          setNewCustPhone("");
          setNewCustAddress("");
          refetchCustomers();
        },
        onError: (err: unknown) => {
          const error = err as { message?: string };
          showAlert(error?.message || "Gagal menambahkan pelanggan", "danger");
        },
      }
    );
  };

  // Update customers list when data changes
  useEffect(() => {
    if (customersData?.data) {
      if (customerPage === 1) {
        setCustomersList((prev) => {
          let newData = [...customersData.data];
          // Ensure selected customer is always in the list so Autocomplete doesn't reset it (which causes infinite loop)
          if (customerId) {
            const selected = prev.find((c: any) => c.id === customerId);
            if (selected && !newData.some((c: any) => c.id === customerId)) {
              newData = [selected, ...newData];
            }
          }
          return newData;
        });
      } else {
        setCustomersList((prev) => {
          const newItems = customersData.data.filter(
            (c: any) => !prev.some((p) => p.id === c.id)
          );
          return [...prev, ...newItems];
        });
      }
    }
  }, [customersData, customerPage, customerId]);

  // Handle scroll to load more manually via ref
  useEffect(() => {
    let attached = false;
    let el: HTMLElement | null = null;
    let interval: ReturnType<typeof setInterval>;

    const handleScrollEvent = () => {
      if (!el) return;
      // toleransi 10px-20px dari bawah
      const isAtBottom = el.scrollHeight - el.scrollTop <= el.clientHeight + 20;
      
      if (isAtBottom && !isLoadingCustomers && customersData && customersData.pagination.page < customersData.pagination.totalPages) {
        setCustomerPage((prev) => prev + 1);
      }
    };

    const attemptAttach = () => {
      el = scrollerRef.current;
      if (el && !attached) {
        el.addEventListener("scroll", handleScrollEvent);
        attached = true;
        clearInterval(interval);
      }
    };

    interval = setInterval(attemptAttach, 100);
    attemptAttach();

    return () => {
      clearInterval(interval);
      if (attached && el) {
        el.removeEventListener("scroll", handleScrollEvent);
      }
    };
  }, [isLoadingCustomers, customersData, isAutocompleteOpen]);

  const handleInputChange = (val: string) => {
    setCustomerSearch(val);
    setCustomerPage(1);
  };

  const categories = categoriesData || [];
  const paymentMethods = selectablePaymentMethods(paymentMethodsData || []);
  const promotions = promotionsData || [];

  const selectedCustomer = customersList.find((c: any) => c.id === customerId) || (customersData?.data || []).find((c: any) => c.id === customerId);

  const totalSubtotal = items.reduce((acc, item) => {
    const category = categories.find((c) => c.id === item.categoryId);
    if (category && item.quantity) {
      return acc + category.pricePerUnit * (parseQuantity(item.quantity) ?? 0);
    }
    return acc;
  }, 0);

  // Kalkulasi diskon promo
  let promoDiscount = 0;
  if (promotionId) {
    const promo = promotions.find((p: any) => p.id === promotionId);
    if (promo && promo.isActive && totalSubtotal >= promo.minOrderValue) {
      if (promo.discountType === "PERCENTAGE") {
        let calc = totalSubtotal * (promo.discountValue / 100);
        if (promo.maxDiscount && calc > promo.maxDiscount) calc = promo.maxDiscount;
        promoDiscount = calc;
      } else {
        promoDiscount = promo.discountValue;
      }
    }
  }

  // Kalkulasi points (1 poin = Rp 10.000 diskon misal. Tapi wait, logic default poin blm ditentukan nilainya)
  // Misal 1 point = diskon Rp 1.000 jika digunakan
  let pointsDiscount = 0;
  let pointsToUse = 0;
  if (usePoints && selectedCustomer?.points) {
    pointsToUse = selectedCustomer.points;
    pointsDiscount = pointsToUse * 1000; // Asumsi 1 poin = Rp 1.000
    if (pointsDiscount > totalSubtotal - promoDiscount) {
       // Cap poin diskon hingga tidak minus
       pointsDiscount = totalSubtotal - promoDiscount;
       pointsToUse = Math.ceil(pointsDiscount / 1000);
    }
  }

  const totalDiscount = promoDiscount + pointsDiscount;
  const grandTotal = Math.max(0, totalSubtotal - totalDiscount);

  const minQuantityOf = (categoryId: string) =>
    categories.find((c) => c.id === categoryId)?.minQuantity ?? 0;
  const itemBelowMinimum = (i: { categoryId: string; quantity: string }) => {
    const min = minQuantityOf(i.categoryId);
    const qty = parseQuantity(i.quantity);
    return min > 0 && qty !== null && qty < min;
  };
  const belowMinimumItem = items.find(itemBelowMinimum);

  const isFormIncomplete =
    !customerId ||
    items.some(
      (i) => !i.categoryId || !isValidQuantity(i.quantity),
    ) ||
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
    if (isFormIncomplete) {
      showAlert(
        "Mohon lengkapi semua data wajib (Pelanggan, Layanan, Berat/Jumlah, dan Metode Pembayaran jika lunas) dengan benar.",
        "warning",
      );
      return;
    }

    createOrder.mutate(
      {
        customerId,
        items: items.map((i) => ({
          categoryId: i.categoryId,
          quantity: parseQuantity(i.quantity) ?? 0,
        })),
        notes: notes || undefined,
        paymentMethodId:
          paymentStatus === "PAID" ? paymentMethodId || null : null,
        paymentStatus,
        discount: totalDiscount,
        promotionId: promotionId || undefined,
        pointsUsed: pointsToUse,
        parfume: parfume || undefined,
      },
      {
        onSuccess: () => {
          showAlert("Pesanan berhasil dibuat!", "success");
          setCustomerId("");
          setItems([{ categoryId: "", quantity: "" }]);
          setNotes("");
          setPaymentMethodId("");
          setPaymentStatus("UNPAID");
          setParfume("");
          setPromotionId("");
          setUsePoints(false);
          onClose();
        },
        onError: (error: unknown) => {
          const err = error as { message?: string };
          showAlert(err?.message || "Gagal membuat pesanan", "danger");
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

  const updateItem = (
    index: number,
    field: "categoryId" | "quantity",
    value: string,
  ) => {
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

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Buat Pesanan Baru"
        onSubmit={handleSubmit}
        submitText="Buat Pesanan"
        isSubmitDisabled={isFormIncomplete || createOrder.isPending}
        isLoading={createOrder.isPending}
        size="2xl"
        isDismissable={false}
      >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Pelanggan <span className="text-danger">*</span></span>
          <Button
            size="sm"
            variant="light"
            color="primary"
            className="font-bold h-7 px-2 text-xs"
            startContent={<span className="material-symbols-outlined text-[16px]">person_add</span>}
            onPress={() => setShowNewCustModal(true)}
          >
            Pelanggan Baru
          </Button>
        </div>
        <Autocomplete
          label="Pilih Pelanggan"
          placeholder="Cari pelanggan..."
          selectedKey={customerId}
          onSelectionChange={(key) => setCustomerId((key as string) || "")}
          onInputChange={handleInputChange}
          onOpenChange={setIsAutocompleteOpen}
          defaultFilter={() => true}
          isLoading={isLoadingCustomers}
          variant="bordered"
          scrollRef={scrollerRef as React.RefObject<HTMLElement>}
          items={customersList}
        >
          {(c: any) => (
            <AutocompleteItem
              key={c.id}
              value={c.id}
              textValue={`${c.name} (${c.phone})`}
            >
              {c.name} ({c.phone})
            </AutocompleteItem>
          )}
        </Autocomplete>

        <div className="flex flex-col gap-2">
          {items.map((item, index) => {
            const selectedCategory = categories.find(
              (c) => c.id === item.categoryId,
            );
            const quantityStep = ["kg", "kilogram"].includes(
              selectedCategory?.unit?.trim().toLowerCase() ?? "",
            )
              ? 0.5
              : 1;
            const minQuantity = selectedCategory?.minQuantity ?? 0;
            const parsedQuantity = parseQuantity(item.quantity);
            const belowMinimum =
              minQuantity > 0 &&
              parsedQuantity !== null &&
              parsedQuantity < minQuantity;
            const adjustQuantity = (delta: number) => {
              const current = parseQuantity(item.quantity) ?? 0;
              const next = Math.max(
                quantityStep,
                minQuantity,
                Math.round((current + delta) * 10) / 10,
              );
              updateItem(index, "quantity", formatQuantity(next));
            };
            return (
              <div
                key={index}
                className="flex flex-col gap-2 sm:flex-row sm:items-start"
              >
                <Select
                  label="Layanan"
                  placeholder="Pilih layanan..."
                  selectedKeys={item.categoryId ? [item.categoryId] : []}
                  onChange={(e) =>
                    updateItem(index, "categoryId", e.target.value)
                  }
                  isLoading={isLoadingCategories}
                  variant="bordered"
                  className="w-full min-w-0 flex-1"
                  classNames={{
                    mainWrapper: "min-w-0 w-full",
                    trigger: "min-w-0",
                    value: "truncate",
                  }}
                >
                  {categories.map((c) => (
                    <SelectItem
                      key={c.id}
                      value={c.id}
                      textValue={`${c.name} (Rp ${formatMoneyAmount(c.pricePerUnit)}/${normalizeUnitDisplay(c.unit)})`}
                    >
                      {c.name} (Rp {formatMoneyAmount(c.pricePerUnit)}/
                      {normalizeUnitDisplay(c.unit)})
                    </SelectItem>
                  ))}
                </Select>

                <div className="flex w-full items-stretch gap-2 sm:w-auto">
                  <Button
                    isIconOnly
                    variant="bordered"
                    aria-label="Kurangi jumlah"
                    onPress={() => adjustQuantity(-quantityStep)}
                    className="h-14 w-14 shrink-0"
                  >
                    <Minus className="h-6 w-6" />
                  </Button>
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
                    className="min-w-0 flex-1 sm:w-32 sm:flex-none"
                    classNames={{
                      input: "text-center text-lg font-semibold",
                    }}
                  />
                  <Button
                    isIconOnly
                    variant="bordered"
                    aria-label="Tambah jumlah"
                    onPress={() => adjustQuantity(quantityStep)}
                    className="h-14 w-14 shrink-0"
                  >
                    <Plus className="h-6 w-6" />
                  </Button>
                </div>

                {items.length > 1 && (
                  <Button
                    isIconOnly
                    color="danger"
                    variant="light"
                    aria-label="Hapus layanan"
                    onPress={() => removeItem(index)}
                    className="h-12 w-12 shrink-0 self-end sm:mt-1 sm:self-auto"
                  >
                    <Trash2 className="h-5 w-5" />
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

        <div className="flex flex-col gap-2">
          <Input
            type="text"
            label="Subtotal"
            value={formatMoneyAmount(totalSubtotal)}
            isReadOnly
            startContent={<span className="text-default-400 text-small">Rp</span>}
            variant="bordered"
          />

          <Select
            label="Promo / Kupon (Opsional)"
            placeholder="Pilih promo yang tersedia"
            selectedKeys={promotionId ? [promotionId] : []}
            onChange={(e) => setPromotionId(e.target.value)}
            variant="bordered"
            startContent={<Percent className="w-4 h-4 text-default-400" />}
          >
            {promotions.filter((p: any) => p.isActive).map((p: any) => {
              const isDisabled = totalSubtotal < p.minOrderValue;
              return (
                <SelectItem key={p.id} value={p.id} textValue={p.code} className={isDisabled ? "opacity-50" : ""}>
                  <div className="flex flex-col">
                    <span className="font-bold">{p.code}</span>
                    <span className="text-xs text-default-400">
                      Min. Pesanan: {formatRupiah(p.minOrderValue)} {isDisabled && "(Subtotal kurang)"}
                    </span>
                  </div>
                </SelectItem>
              );
            })}
          </Select>

          {selectedCustomer && selectedCustomer.points > 0 && (
            <div className="flex items-center gap-2 p-3 border border-default-200 rounded-xl bg-default-50">
              <Checkbox isSelected={usePoints} onValueChange={setUsePoints} color="primary" />
              <div className="flex flex-col">
                <span className="text-sm font-semibold">Gunakan Poin ({selectedCustomer.points} poin)</span>
                <span className="text-xs text-default-500">
                  Akan memotong {formatRupiah(selectedCustomer.points * 1000)}
                </span>
              </div>
            </div>
          )}

          <div className="flex justify-between items-center p-4 bg-primary-50 rounded-xl border border-primary/20">
            <span className="text-sm font-semibold text-primary-800">Total Bayar</span>
            <span className="text-xl font-bold text-primary">
              {formatRupiah(grandTotal)}
            </span>
          </div>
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
                {pm.name}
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

    <Modal
      isOpen={showNewCustModal}
      onClose={() => setShowNewCustModal(false)}
      title="Tambah Pelanggan Baru"
      onSubmit={handleQuickCreateCustomer}
      submitText="Simpan & Pilih"
      isLoading={createCustomer.isPending}
    >
      <div className="flex flex-col gap-3">
        <Input
          label="Nama Pelanggan"
          placeholder="Contoh: Budi Santoso"
          value={newCustName}
          onChange={(e) => setNewCustName(e.target.value)}
          variant="bordered"
          isRequired
          autoFocus
        />
        <Input
          label="Nomor WhatsApp / HP"
          placeholder="Contoh: 08123456789"
          value={newCustPhone}
          onChange={(e) => setNewCustPhone(e.target.value)}
          variant="bordered"
          isRequired
        />
        <Textarea
          label="Alamat (Opsional)"
          placeholder="Contoh: Jl. Melati No. 12"
          value={newCustAddress}
          onChange={(e) => setNewCustAddress(e.target.value)}
          variant="bordered"
          minRows={2}
        />
      </div>
    </Modal>
  </>
);
}
