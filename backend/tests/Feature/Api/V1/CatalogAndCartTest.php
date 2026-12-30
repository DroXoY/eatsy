<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Models\Menu;
use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class CatalogAndCartTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
    }

    public function test_public_catalog_returns_active_menus_categories_and_filters_accurately(): void
    {
        // Sembunyikan satu menu dan set satu menu stok 0
        $hiddenMenu = Menu::query()->where('name', 'Chicken Salted Egg Rice')->firstOrFail();
        $hiddenMenu->update(['is_available' => false]);

        $outOfStockMenu = Menu::query()->where('name', 'Mie Ayam Pangsit')->firstOrFail();
        $outOfStockMenu->update(['stock' => 0]);

        $response = $this->getJson('/api/v1/catalog');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(3, 'data.tenants')
            ->assertJsonCount(3, 'data.categories')
            ->assertJsonCount(5, 'data.menus');

        // Menu stok 0 tetap tampil agar pembeli melihat badge "Habis"
        $names = collect($response->json('data.menus'))->pluck('name')->all();
        $this->assertContains('Mie Ayam Pangsit', $names);
        $this->assertNotContains('Chicken Salted Egg Rice', $names);

        // Filter berdasarkan kategori resmi (Minuman)
        $drinkResponse = $this->getJson('/api/v1/catalog?category_slug=minuman');
        $drinkResponse->assertOk()->assertJsonCount(2, 'data.menus');

        // Filter berdasarkan stan
        $tenantResponse = $this->getJson('/api/v1/catalog?tenant_slug=kedai-pak-djo');
        $tenantResponse->assertOk()->assertJsonCount(2, 'data.menus');

        // Pencarian
        $searchResponse = $this->getJson('/api/v1/catalog?search=geprek');
        $searchResponse->assertOk()->assertJsonCount(1, 'data.menus');
    }

    public function test_cart_estimate_groups_items_by_tenant_and_calculates_totals_from_server_prices(): void
    {
        $geprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail();
        $lemon = Menu::query()->where('name', 'Es Teh Lemon')->firstOrFail();
        $mie = Menu::query()->where('name', 'Mie Ayam Pangsit')->firstOrFail();
        $mie->update(['stock' => 2]);

        $response = $this->postJson('/api/v1/cart/estimate', [
            'items' => [
                ['menu_id' => $geprek->id, 'quantity' => 2],
                ['menu_id' => $lemon->id, 'quantity' => 3],
                ['menu_id' => $mie->id, 'quantity' => 5], // melebihi stok 2
            ],
        ]);

        $expectedSubtotal = (18000 * 2) + (5000 * 3) + (14000 * 2);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.tenant_count', 3)
            ->assertJsonPath('data.item_count', 7)
            ->assertJsonPath('data.subtotal_amount', $expectedSubtotal)
            ->assertJsonPath('data.service_fee_amount', 1000)
            ->assertJsonPath('data.total_amount', $expectedSubtotal + 1000)
            ->assertJsonCount(1, 'data.warnings')
            ->assertJsonPath('data.warnings.0.code', 'INSUFFICIENT_STOCK');
    }
}
