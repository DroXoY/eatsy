<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\StockMovementReason;
use App\Models\Menu;
use App\Models\MenuCategory;
use App\Models\StockMovement;
use App\Models\User;
use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

final class TenantMenuManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
    }

    public function test_tenant_owner_can_crud_menu_toggle_availability_update_stock_and_toggle_status(): void
    {
        Storage::fake('public');

        $buRini = User::query()->where('email', 'rini@tenant.com')->firstOrFail();
        $camilan = MenuCategory::query()->where('slug', 'camilan')->firstOrFail();

        // 1. Create menu dengan foto upload
        $createResponse = $this->actingAs($buRini, 'sanctum')->post('/api/v1/tenant/menus', [
            'category_id' => $camilan->id,
            'name' => 'Tahu Crispy Pedas',
            'description' => 'Tahu renyah tabur cabai bubuk.',
            'price' => 8000,
            'stock' => 15,
            'unit' => 'porsi',
            'prep_time_minutes' => 6,
            'tag' => 'Menu baru',
            'image' => UploadedFile::fake()->image('tahu.jpg', 400, 400),
        ]);

        $createResponse->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.name', 'Tahu Crispy Pedas')
            ->assertJsonPath('data.category.slug', 'camilan')
            ->assertJsonPath('data.stock', 15);

        $menuId = (int) $createResponse->json('data.id');
        $imageUrl = (string) $createResponse->json('data.image_url');
        $this->assertStringStartsWith('/storage/menus/', $imageUrl);

        // 2. Edit menu, kosongkan tag/deskripsi ke null, & toggle nonaktif
        $this->actingAs($buRini, 'sanctum')
            ->patchJson("/api/v1/tenant/menus/{$menuId}", [
                'price' => 9000,
                'tag' => '',
                'description' => '',
                'is_available' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.price', 9000)
            ->assertJsonPath('data.tag', null)
            ->assertJsonPath('data.description', null)
            ->assertJsonPath('data.is_available', false);

        // 2b. Validasi upload file MIME palsu (PHP berkedok .jpg) wajib ditolak 422
        $tmpFakePath = tempnam(sys_get_temp_dir(), 'eatsy_fake_');
        file_put_contents($tmpFakePath, "<?php echo 'hack'; ?>");
        $fakePhp = new UploadedFile($tmpFakePath, 'evil.jpg', 'image/jpeg', null, true);

        try {
            $this->actingAs($buRini, 'sanctum')
                ->postJson('/api/v1/tenant/menus', [
                    'category_id' => $camilan->id,
                    'name' => 'Menu File Palsu',
                    'price' => 5000,
                    'stock' => 5,
                    'image' => $fakePhp,
                ])
                ->assertStatus(422);
        } finally {
            @unlink($tmpFakePath);
        }

        // 3. Update stok cepat & cek stock_movements audit log
        $this->actingAs($buRini, 'sanctum')
            ->patchJson("/api/v1/tenant/menus/{$menuId}/stock", [
                'stock' => 25,
            ])
            ->assertOk()
            ->assertJsonPath('data.stock', 25);

        $latestMovement = StockMovement::query()
            ->where('menu_id', $menuId)
            ->latest('id')
            ->firstOrFail();

        $this->assertSame(15, $latestMovement->stock_before);
        $this->assertSame(25, $latestMovement->stock_after);
        $this->assertSame(10, $latestMovement->change_qty);
        $this->assertSame(StockMovementReason::ManualRestock, $latestMovement->reason);

        // 4. Toggle buka/tutup stan
        $this->actingAs($buRini, 'sanctum')
            ->patchJson('/api/v1/tenant/status', ['is_open' => false])
            ->assertOk()
            ->assertJsonPath('data.is_open', false);

        // 5. Soft delete menu
        $this->actingAs($buRini, 'sanctum')
            ->deleteJson("/api/v1/tenant/menus/{$menuId}")
            ->assertOk();

        $this->assertSoftDeleted('menus', ['id' => $menuId]);
    }

    public function test_tenant_cannot_modify_another_tenants_menu_and_student_is_forbidden(): void
    {
        $pakDjo = User::query()->where('email', 'djo@tenant.com')->firstOrFail();
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $buRiniMenu = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail();

        // Tenant B tidak boleh ubah/hapus/atur stok menu milik Tenant A
        $this->actingAs($pakDjo, 'sanctum')
            ->patchJson("/api/v1/tenant/menus/{$buRiniMenu->id}", ['price' => 1000])
            ->assertForbidden();

        $this->actingAs($pakDjo, 'sanctum')
            ->patchJson("/api/v1/tenant/menus/{$buRiniMenu->id}/stock", ['stock' => 0])
            ->assertForbidden();

        $this->actingAs($pakDjo, 'sanctum')
            ->deleteJson("/api/v1/tenant/menus/{$buRiniMenu->id}")
            ->assertForbidden();

        // Mahasiswa tidak boleh mengakses endpoint tenant
        $this->actingAs($student, 'sanctum')
            ->getJson('/api/v1/tenant/menus')
            ->assertForbidden();
    }
}
