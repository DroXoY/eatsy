<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\StockMovementReason;
use App\Enums\UserRole;
use App\Models\Menu;
use App\Models\MenuCategory;
use App\Models\StockMovement;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Seeder;

final class InitialDataSeeder extends Seeder
{
    public function run(): void
    {
        $defaultPassword = (string) config('eatsy.default_seed_password', 'password');

        // 1. Admin Pengelola Kantin
        User::query()->updateOrCreate(
            ['email' => 'admin@eatsy.id'],
            [
                'name' => 'Admin Kantin Undika',
                'role' => UserRole::Admin,
                'username' => 'admin',
                'password' => $defaultPassword,
                'is_active' => true,
            ],
        );

        // 2. Akun Mahasiswa (sesuai SCHEMA.md §3.5 & prototipe)
        $students = [
            ['username' => 'mhs1', 'name' => 'MHS 1', 'nim' => '24410100001', 'email' => 'mhs1@dinamika.ac.id'],
            ['username' => 'mhs2', 'name' => 'MHS 2', 'nim' => '24410100002', 'email' => 'mhs2@dinamika.ac.id'],
            ['username' => 'mhs3', 'name' => 'MHS 3', 'nim' => '24410100003', 'email' => 'mhs3@dinamika.ac.id'],
        ];

        foreach ($students as $student) {
            User::query()->updateOrCreate(
                ['email' => $student['email']],
                [
                    'name' => $student['name'],
                    'role' => UserRole::Student,
                    'nim' => $student['nim'],
                    'username' => $student['username'],
                    'password' => $defaultPassword,
                    'is_active' => true,
                ],
            );
        }

        // 3. Pemilik Stan & Tenant (sesuai SCHEMA.md §3.5)
        $tenantsData = [
            [
                'owner_name' => 'Bu Rini',
                'email' => 'rini@tenant.com',
                'username' => 'rini',
                'name' => 'Dapur Bu Rini',
                'slug' => 'dapur-bu-rini',
                'specialty' => 'Ayam & rice bowl',
                'initials' => 'BR',
                'badge_color' => '#ffede6',
                'default_prep_minutes' => 12,
                'commission_rate_bps' => 500,
                'bank_name' => 'BCA',
                'bank_account_number' => '1230456781',
                'bank_account_name' => 'Rini Wulandari',
            ],
            [
                'owner_name' => 'Pak Djo',
                'email' => 'djo@tenant.com',
                'username' => 'djo',
                'name' => 'Kedai Pak Djo',
                'slug' => 'kedai-pak-djo',
                'specialty' => 'Nasi goreng & mi',
                'initials' => 'PD',
                'badge_color' => '#fff0c8',
                'default_prep_minutes' => 10,
                'commission_rate_bps' => 500,
                'bank_name' => 'BRI',
                'bank_account_number' => '008201994412',
                'bank_account_name' => 'Djoko Santoso',
            ],
            [
                'owner_name' => 'Kak Sari',
                'email' => 'sari@tenant.com',
                'username' => 'sari',
                'name' => 'Seger Bar',
                'slug' => 'seger-bar',
                'specialty' => 'Minuman dingin',
                'initials' => 'SB',
                'badge_color' => '#e8f3d2',
                'default_prep_minutes' => 4,
                'commission_rate_bps' => 500,
                'bank_name' => 'Mandiri',
                'bank_account_number' => '142008891234',
                'bank_account_name' => 'Sari Kusuma',
            ],
        ];

        $tenantsBySlug = [];
        $ownersBySlug = [];

        foreach ($tenantsData as $tenantData) {
            $owner = User::query()->updateOrCreate(
                ['email' => $tenantData['email']],
                [
                    'name' => $tenantData['owner_name'],
                    'role' => UserRole::TenantOwner,
                    'username' => $tenantData['username'],
                    'password' => $defaultPassword,
                    'is_active' => true,
                ],
            );

            $tenant = Tenant::query()->updateOrCreate(
                ['slug' => $tenantData['slug']],
                [
                    'owner_user_id' => $owner->id,
                    'name' => $tenantData['name'],
                    'specialty' => $tenantData['specialty'],
                    'initials' => $tenantData['initials'],
                    'badge_color' => $tenantData['badge_color'],
                    'is_open' => true,
                    'is_active' => true,
                    'open_time' => '08:00:00',
                    'close_time' => '16:00:00',
                    'default_prep_minutes' => $tenantData['default_prep_minutes'],
                    'commission_rate_bps' => $tenantData['commission_rate_bps'],
                    'bank_name' => $tenantData['bank_name'],
                    'bank_account_number' => $tenantData['bank_account_number'],
                    'bank_account_name' => $tenantData['bank_account_name'],
                ],
            );

            $tenantsBySlug[$tenant->slug] = $tenant;
            $ownersBySlug[$tenant->slug] = $owner;
        }

        // 4. Kategori Resmi Menu
        $categoriesData = [
            ['name' => 'Makanan berat', 'slug' => 'makanan-berat', 'sort_order' => 1],
            ['name' => 'Minuman', 'slug' => 'minuman', 'sort_order' => 2],
            ['name' => 'Camilan', 'slug' => 'camilan', 'sort_order' => 3],
        ];

        $categoriesBySlug = [];
        foreach ($categoriesData as $cat) {
            $category = MenuCategory::query()->updateOrCreate(
                ['slug' => $cat['slug']],
                ['name' => $cat['name'], 'sort_order' => $cat['sort_order']],
            );
            $categoriesBySlug[$category->slug] = $category;
        }

        // 5. 6 Menu Awal (sesuai SCHEMA.md §3.5 & gambar WebP terkompresi)
        $menusData = [
            [
                'tenant_slug' => 'dapur-bu-rini',
                'category_slug' => 'makanan-berat',
                'name' => 'Ayam Geprek Sambal Bawang',
                'description' => 'Ayam krispi geprek sambal bawang segar dengan nasi hangat dan lalapan.',
                'price' => 18000,
                'stock' => 8,
                'unit' => 'porsi',
                'prep_time_minutes' => 12,
                'tag' => 'Terlaris',
                'image_url' => '/assets/ayam-geprek.webp',
            ],
            [
                'tenant_slug' => 'dapur-bu-rini',
                'category_slug' => 'makanan-berat',
                'name' => 'Chicken Salted Egg Rice',
                'description' => 'Potongan ayam renyah saus telur asin creamy di atas nasi hangat.',
                'price' => 22000,
                'stock' => 5,
                'unit' => 'porsi',
                'prep_time_minutes' => 12,
                'tag' => 'Menu baru',
                'image_url' => '/assets/salted-egg.webp',
            ],
            [
                'tenant_slug' => 'kedai-pak-djo',
                'category_slug' => 'makanan-berat',
                'name' => 'Nasi Goreng Kampung',
                'description' => 'Nasi goreng bumbu kampung dengan telur ceplok, suwiran ayam, dan kerupuk.',
                'price' => 15000,
                'stock' => 12,
                'unit' => 'porsi',
                'prep_time_minutes' => 10,
                'tag' => 'Favorit',
                'image_url' => '/assets/nasi-goreng.webp',
            ],
            [
                'tenant_slug' => 'kedai-pak-djo',
                'category_slug' => 'makanan-berat',
                'name' => 'Mie Ayam Pangsit',
                'description' => 'Mie kenyal topping ayam kecap gurih dan pangsit rebus hangat.',
                'price' => 14000,
                'stock' => 4,
                'unit' => 'porsi',
                'prep_time_minutes' => 8,
                'tag' => 'Rekomendasi',
                'image_url' => '/assets/mie-ayam.webp',
            ],
            [
                'tenant_slug' => 'seger-bar',
                'category_slug' => 'minuman',
                'name' => 'Es Teh Lemon',
                'description' => 'Teh seduh segar dengan perasan lemon asli dan es batu.',
                'price' => 5000,
                'stock' => 18,
                'unit' => 'gelas',
                'prep_time_minutes' => 3,
                'tag' => 'Segar',
                'image_url' => '/assets/es-teh-lemon.webp',
            ],
            [
                'tenant_slug' => 'seger-bar',
                'category_slug' => 'minuman',
                'name' => 'Es Cokelat Creamy',
                'description' => 'Cokelat kental creamy dingin favorit jam istirahat.',
                'price' => 9000,
                'stock' => 7,
                'unit' => 'gelas',
                'prep_time_minutes' => 3,
                'tag' => 'Favorit',
                'image_url' => '/assets/es-cokelat.webp',
            ],
        ];

        foreach ($menusData as $menuData) {
            $tenant = $tenantsBySlug[$menuData['tenant_slug']];
            $category = $categoriesBySlug[$menuData['category_slug']];
            $owner = $ownersBySlug[$menuData['tenant_slug']];

            $menu = Menu::query()->withTrashed()->updateOrCreate(
                [
                    'tenant_id' => $tenant->id,
                    'name' => $menuData['name'],
                ],
                [
                    'category_id' => $category->id,
                    'description' => $menuData['description'],
                    'price' => $menuData['price'],
                    'stock' => $menuData['stock'],
                    'unit' => $menuData['unit'],
                    'prep_time_minutes' => $menuData['prep_time_minutes'],
                    'tag' => $menuData['tag'],
                    'image_url' => $menuData['image_url'],
                    'is_available' => true,
                    'deleted_at' => null,
                ],
            );

            if ($menu->stockMovements()->doesntExist() && $menu->stock > 0) {
                StockMovement::query()->create([
                    'menu_id' => $menu->id,
                    'actor_user_id' => $owner->id,
                    'change_qty' => $menu->stock,
                    'stock_before' => 0,
                    'stock_after' => $menu->stock,
                    'reason' => StockMovementReason::ManualRestock,
                    'created_at' => now(),
                ]);
            }
        }
    }
}
