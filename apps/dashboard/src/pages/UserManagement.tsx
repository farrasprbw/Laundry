import { useState } from 'react';
import { Modal } from '../components/ui/Modal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { useUsers, useCreateUser, useUpdateUserRole, useUpdateUser, useDeleteUser } from '../hooks/use-users';
import { useBranches } from '../hooks/use-branches';
import type { UserRole, UserInfo } from '../types/api';
import { Button, Input, Select, SelectItem, Table, TableHeader, TableColumn, TableBody, TableRow, TableCell, Chip, Tooltip } from '@nextui-org/react';
import { TableSkeleton } from '../components/ui/TableSkeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { QueryErrorState } from '../components/ui/QueryErrorState';
import { useAlert } from '../contexts/AlertContext';

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  worker: 'Karyawan',
};


export function UserManagement() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<UserRole>('worker');

  // Create form state
  const [formName, setFormName] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('worker');
  const [formBranchId, setFormBranchId] = useState('');

  // Edit form state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editBranchId, setEditBranchId] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [editPassword, setEditPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [confirmState, setConfirmState] = useState<{ open: boolean, data: { id: string, name: string } | null }>({ open: false, data: null });

  const { data: users = [], isLoading, error } = useUsers();
  const { data: branches = [] } = useBranches();
  const createMutation = useCreateUser();
  const updateRoleMutation = useUpdateUserRole();
  const updateUserMutation = useUpdateUser();
  const deleteMutation = useDeleteUser();
  const { showAlert } = useAlert();

  const handleCreateUser = async () => {
    if (!formName.trim() || !formUsername.trim() || !formPassword.trim()) return;
    try {
      await createMutation.mutateAsync({
        name: formName.trim(),
        username: formUsername.trim(),
        phone: formPhone.trim(),
        password: formPassword,
        role: formRole,
        branchId: formRole === 'worker' ? (formBranchId || null) : null,
      });
      setFormName('');
      setFormUsername('');
      setFormPhone('');
      setFormPassword('');
      setFormRole('worker');
      setFormBranchId('');
      showAlert('Pengguna baru berhasil dibuat', 'success');
      setIsCreateModalOpen(false);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } }; message?: string };
      showAlert(err?.response?.data?.error || 'Gagal membuat pengguna', "danger");
    }
  };

  const openEditModal = (user: UserInfo) => {
    setEditUserId(user.id);
    setEditName(user.name);
    setEditUsername(user.username);
    setEditPhone(user.phone || '');
    setEditBranchId(user.branchId || '');
    setEditPassword('');
    setShowEditPassword(false);
    setIsEditModalOpen(true);
  };

  const handleUpdateUser = async () => {
    if (!editUserId || !editName.trim() || !editUsername.trim()) return;
    try {
      const currentUser = users.find(u => u.id === editUserId);
      const input: Record<string, string | null | undefined> = {
        name: editName.trim(),
        username: editUsername.trim(),
        phone: editPhone.trim(),
      };
      if (editPassword) {
        input.password = editPassword;
      }
      if (currentUser?.role === 'worker') {
        input.branchId = editBranchId || null;
      }

      await updateUserMutation.mutateAsync({
        id: editUserId,
        input,
      });
      showAlert('Data pengguna berhasil diperbarui', 'success');
      setIsEditModalOpen(false);
      setEditUserId(null);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } }; message?: string };
      showAlert(err?.response?.data?.error || 'Gagal memperbarui pengguna', "danger");
    }
  };

  const openRoleModal = (userId: string, currentRole: UserRole) => {
    setSelectedUserId(userId);
    setSelectedRole(currentRole);
    setIsRoleModalOpen(true);
  };

  const handleUpdateRole = async () => {
    if (!selectedUserId) return;
    try {
      await updateRoleMutation.mutateAsync({ id: selectedUserId, role: selectedRole });
      showAlert('Peran pengguna berhasil diubah', 'success');
      setIsRoleModalOpen(false);
      setSelectedUserId(null);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } }; message?: string };
      showAlert(err?.response?.data?.error || 'Gagal mengubah peran', "danger");
    }
  };

  const handleDeleteUser = (id: string, name: string) => {
    setConfirmState({ open: true, data: { id, name } });
  };

  const onConfirmDelete = async () => {
    if (!confirmState.data) return;
    try {
      await deleteMutation.mutateAsync(confirmState.data.id);
      showAlert('Pengguna berhasil dihapus', 'success');
      setConfirmState({ open: false, data: null });
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: string } }; message?: string };
      showAlert(err?.response?.data?.error || 'Gagal menghapus pengguna', "danger");
    }
  };

  return (
    <div className="pt-24 px-container-padding-mobile md:px-container-padding-desktop pb-24 md:pb-10 w-full flex-1">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h2 className="text-headline-lg font-headline-lg text-on-background flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-3xl">admin_panel_settings</span>
            Manajemen Pengguna
          </h2>
          <p className="text-body-md font-body-md text-on-surface-variant mt-1">Kelola pengguna dan peran.</p>
        </div>
        <Button
          color="primary"
          onPress={() => setIsCreateModalOpen(true)}
          startContent={<span className="material-symbols-outlined">person_add</span>}
          className="rounded-xl py-6 px-5 shadow-md text-label-md font-label-md text-white"
        >
          Tambah Pengguna
        </Button>
      </div>

      {/* Role Matrix Legend */}
      <div className="bg-surface-container-lowest rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] border border-outline-variant/20 p-6 mb-6">
        <h3 className="text-label-md font-label-md text-on-surface-variant mb-4 uppercase tracking-wider">Peran Pengguna</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-primary/5 border border-primary/10">
            <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">shield</span>
            <div>
              <p className="text-label-md font-label-md text-on-background font-bold">Super Admin</p>
              <p className="text-body-sm text-on-surface-variant">Akses semua fitur termasuk Manajemen Pengguna</p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 rounded-lg bg-secondary/5 border border-secondary/10">
            <span className="material-symbols-outlined text-secondary text-[20px] mt-0.5">verified_user</span>
            <div>
              <p className="text-label-md font-label-md text-on-background font-bold">Admin</p>
              <p className="text-body-sm text-on-surface-variant">Semua fitur kecuali Manajemen Pengguna</p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-variant/30 border border-outline-variant/20">
            <span className="material-symbols-outlined text-on-surface-variant text-[20px] mt-0.5">person</span>
            <div>
              <p className="text-label-md font-label-md text-on-background font-bold">Karyawan</p>
              <p className="text-body-sm text-on-surface-variant">Tugas laundry dan pesanan</p>
            </div>
          </div>
        </div>
      </div>

      {/* Loading / Error */}
      {isLoading && (
        <div className="p-6">
          <TableSkeleton rows={4} columns={5} />
        </div>
      )}

      {error && (
        <QueryErrorState error={error as Error} onRetry={() => window.location.reload()} compact />
      )}

      {!isLoading && !error && (
        <div className="bg-surface-container-lowest rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] border border-outline-variant/20 overflow-hidden p-6">
          <div className="overflow-x-auto w-full">
            <Table aria-label="Tabel Pengguna" removeWrapper shadow="none" className="min-w-max w-full">
            <TableHeader>
              <TableColumn className="bg-surface-container-low text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">Pengguna</TableColumn>
              <TableColumn className="bg-surface-container-low text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">Nama Pengguna</TableColumn>
              <TableColumn className="bg-surface-container-low text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">Peran</TableColumn>
              <TableColumn className="bg-surface-container-low text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">Cabang / Outlet</TableColumn>
              <TableColumn className="bg-surface-container-low text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider">Dibuat</TableColumn>
              <TableColumn className="bg-surface-container-low text-label-sm font-label-sm text-on-surface-variant uppercase tracking-wider text-right">Aksi</TableColumn>
            </TableHeader>
            <TableBody emptyContent={
              <EmptyState icon="group_add" title="Belum ada pengguna" description="Tambah pengguna baru untuk memulai." />
            }>
              {users.map((u) => (
                <TableRow key={u.id} className="hover:bg-surface-container-lowest transition-colors group">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-label-md">
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium text-on-background">{u.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-on-surface-variant">{u.username}</span>
                      {u.phone && <span className="text-label-sm text-on-surface-variant/70">{u.phone}</span>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="sm"
                      variant="flat"
                      color={
                        u.role === 'super_admin' ? 'primary' :
                          u.role === 'admin' ? 'secondary' : 'default'
                      }
                      className="font-bold border"
                    >
                      {ROLE_LABELS[u.role]}
                    </Chip>
                  </TableCell>
                  <TableCell className="text-on-surface text-body-sm font-medium">
                    {u.role === 'worker' ? (
                      u.branchName ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-secondary/10 text-secondary font-medium text-label-sm">
                          <span className="material-symbols-outlined text-[15px]">store</span>
                          {u.branchName}
                        </span>
                      ) : (
                        <span className="text-on-surface-variant/50 italic text-label-sm">Belum ditugaskan</span>
                      )
                    ) : (
                      <span className="text-on-surface-variant/50 text-label-sm">Semua Cabang</span>
                    )}
                  </TableCell>
                  <TableCell className="text-on-surface-variant text-body-sm">
                    {new Date(u.createdAt).toLocaleDateString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Tooltip content="Ubah Pengguna">
                        <Button
                          isIconOnly
                          size="sm"
                          variant="light"
                          onPress={() => openEditModal(u)}
                          className="text-outline hover:text-primary"
                        >
                          <span className="material-symbols-outlined text-[20px]">edit</span>
                        </Button>
                      </Tooltip>
                      <Tooltip content="Ubah Peran">
                        <Button
                          isIconOnly
                          size="sm"
                          variant="light"
                          onPress={() => openRoleModal(u.id, u.role)}
                          className="text-outline hover:text-primary"
                        >
                          <span className="material-symbols-outlined text-[20px]">manage_accounts</span>
                        </Button>
                      </Tooltip>
                      <Tooltip content="Hapus Pengguna">
                        <Button
                          isIconOnly
                          size="sm"
                          variant="light"
                          onPress={() => handleDeleteUser(u.id, u.name)}
                          disabled={deleteMutation.isPending}
                          className="text-outline hover:text-error"
                        >
                          <span className={deleteMutation.isPending && deleteMutation.variables === u.id ? "material-symbols-outlined animate-spin text-[20px]" : "material-symbols-outlined text-[20px]"}>
                            {deleteMutation.isPending && deleteMutation.variables === u.id ? 'progress_activity' : 'delete'}
                          </span>
                        </Button>
                      </Tooltip>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setFormName('');
          setFormUsername('');
          setFormPhone('');
          setFormPassword('');
          setFormRole('worker');
          setShowPassword(false);
        }}
        title="Tambah Pengguna Baru"
        onSubmit={handleCreateUser}
        isLoading={createMutation.isPending}
        isSubmitDisabled={!formName.trim() || !formUsername.trim() || !formPassword.trim() || createMutation.isPending}
      >
        <div className="flex flex-col gap-4">
          <Input
            type="text"
            label="Nama"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            placeholder="Nama lengkap"
            variant="bordered"
            autoFocus
          />
          <Input
            type="text"
            label="Nama Pengguna"
            value={formUsername}
            onChange={(e) => setFormUsername(e.target.value)}
            placeholder="Masukkan nama pengguna"
            variant="bordered"
          />
          <Input
            type="tel"
            label="No. HP"
            value={formPhone}
            onChange={(e) => setFormPhone(e.target.value.replace(/\D/g, ''))}
            placeholder="Contoh: 081234567890"
            variant="bordered"
          />
          <Input
            type={showPassword ? 'text' : 'password'}
            label="Kata Sandi"
            value={formPassword}
            onChange={(e) => setFormPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
            variant="bordered"
            endContent={
              <Button
                isIconOnly
                size="sm"
                variant="light"
                onPress={() => setShowPassword(!showPassword)}
                className="text-on-surface-variant hover:text-primary"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {showPassword ? 'visibility_off' : 'visibility'}
                </span>
              </Button>
            }
          />
          <Select
            label="Peran"
            selectedKeys={formRole ? [formRole] : []}
            onChange={(e) => setFormRole(e.target.value as UserRole)}
            variant="bordered"
          >
            <SelectItem key="worker" value="worker">Karyawan</SelectItem>
            <SelectItem key="admin" value="admin">Admin</SelectItem>
            <SelectItem key="super_admin" value="super_admin">Super Admin</SelectItem>
          </Select>

          {formRole === 'worker' && (
            <Select
              label="Cabang / Outlet Penugasan"
              placeholder="Pilih Outlet Cabang"
              selectedKeys={formBranchId ? [formBranchId] : []}
              onChange={(e) => setFormBranchId(e.target.value)}
              variant="bordered"
            >
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </SelectItem>
              ))}
            </Select>
          )}
        </div>
      </Modal>

      {/* Update Role Modal */}
      <Modal
        isOpen={isRoleModalOpen}
        onClose={() => {
          setIsRoleModalOpen(false);
          setSelectedUserId(null);
        }}
        title="Ubah Peran Pengguna"
        onSubmit={handleUpdateRole}
        isLoading={updateRoleMutation.isPending}
        isSubmitDisabled={updateRoleMutation.isPending}
      >
        <div className="flex flex-col gap-4">
          <Select
            label="Pilih Peran Baru"
            selectedKeys={selectedRole ? [selectedRole] : []}
            onChange={(e) => setSelectedRole(e.target.value as UserRole)}
            variant="bordered"
          >
            <SelectItem key="worker" value="worker">Karyawan</SelectItem>
            <SelectItem key="admin" value="admin">Admin</SelectItem>
            <SelectItem key="super_admin" value="super_admin">Super Admin</SelectItem>
          </Select>
          <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/20">
            <p className="text-label-sm font-label-sm text-on-surface-variant mb-2">Hak Akses Role:</p>
            {selectedRole === 'super_admin' && (
              <p className="text-body-sm text-on-surface">Semua fitur termasuk Manajemen Pengguna</p>
            )}
            {selectedRole === 'admin' && (
              <p className="text-body-sm text-on-surface">Semua fitur kecuali Manajemen Pengguna</p>
            )}
            {selectedRole === 'worker' && (
              <p className="text-body-sm text-on-surface">Tugas laundry dan pesanan</p>
            )}
          </div>
        </div>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditUserId(null);
          setEditPassword('');
          setShowEditPassword(false);
        }}
        title="Ubah Pengguna"
        onSubmit={handleUpdateUser}
        isLoading={updateUserMutation.isPending}
        isSubmitDisabled={!editName.trim() || !editUsername.trim() || updateUserMutation.isPending}
      >
        <div className="flex flex-col gap-4">
          <Input
            type="text"
            label="Nama"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            placeholder="Nama lengkap"
            variant="bordered"
          />
          <Input
            type="text"
            label="Nama Pengguna"
            value={editUsername}
            onChange={(e) => setEditUsername(e.target.value)}
            placeholder="Nama pengguna untuk masuk"
            variant="bordered"
          />
          <Input
            type="tel"
            label="No. HP"
            value={editPhone}
            onChange={(e) => setEditPhone(e.target.value.replace(/\D/g, ''))}
            placeholder="Contoh: 081234567890"
            variant="bordered"
          />
          <Input
            type={showEditPassword ? 'text' : 'password'}
            label="Kata Sandi Baru"
            value={editPassword}
            onChange={(e) => setEditPassword(e.target.value)}
            placeholder="Kosongkan jika tidak ingin mengubah kata sandi"
            variant="bordered"
            endContent={
              <Button
                isIconOnly
                size="sm"
                variant="light"
                onPress={() => setShowEditPassword(!showEditPassword)}
                className="text-on-surface-variant hover:text-primary"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {showEditPassword ? 'visibility_off' : 'visibility'}
                </span>
              </Button>
            }
          />
          {users.find(u => u.id === editUserId)?.role === 'worker' && (
            <Select
              label="Cabang / Outlet Penugasan"
              placeholder="Pilih Outlet Cabang"
              selectedKeys={editBranchId ? [editBranchId] : []}
              onChange={(e) => setEditBranchId(e.target.value)}
              variant="bordered"
            >
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </SelectItem>
              ))}
            </Select>
          )}
        </div>
      </Modal>

      <ConfirmModal
        isOpen={confirmState.open}
        onClose={() => setConfirmState({ open: false, data: null })}
        onConfirm={onConfirmDelete}
        title="Hapus Pengguna"
        message={`Hapus user "${confirmState.data?.name}"? Aksi ini tidak bisa dibatalkan.`}
        confirmText="Hapus"
        cancelText="Batal"
      />
    </div>
  );
}
