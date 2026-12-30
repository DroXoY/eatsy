<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\OrderType;
use App\Enums\PickupMode;
use App\Models\Tenant;
use Carbon\CarbonImmutable;

final class ScheduleValidationService
{
    public function __construct(
        private readonly EtaCalculatorService $etaCalculatorService,
    ) {}

    /**
     * Memvalidasi mode pengambilan, nomor meja, dan jadwal pre-order terhadap jam operasional kantin & stan.
     *
     * @param  iterable<int, Tenant>  $tenants
     * @return array{
     *     order_type: OrderType,
     *     table_number: ?string,
     *     pickup_mode: PickupMode,
     *     scheduled_pickup_at: ?CarbonImmutable,
     *     timezone: string,
     *     open_time: string,
     *     close_time: string,
     *     min_lead_minutes: int,
     *     earliest_pickup_at: CarbonImmutable,
     *     is_valid: bool,
     *     error_code: ?string,
     *     error_message: ?string
     * }
     */
    public function evaluate(
        iterable $tenants,
        int $maxOverallEtaMinutes,
        string $rawOrderType = OrderType::SelfOrder->value,
        ?string $rawTableNumber = null,
        string $rawPickupMode = PickupMode::Asap->value,
        ?string $rawScheduledPickupAt = null,
        ?CarbonImmutable $now = null,
    ): array {
        $timezone = (string) config('eatsy.canteen_timezone', 'Asia/Jakarta');
        $canteenOpen = $this->normalizeTime((string) config('eatsy.canteen_open_time', '08:00:00'));
        $canteenClose = $this->normalizeTime((string) config('eatsy.canteen_close_time', '16:00:00'));

        $effectiveOpen = $canteenOpen;
        $effectiveClose = $canteenClose;

        foreach ($tenants as $tenant) {
            $tenantOpen = $this->normalizeTime((string) $tenant->open_time);
            $tenantClose = $this->normalizeTime((string) $tenant->close_time);

            if ($tenantOpen > $effectiveOpen) {
                $effectiveOpen = $tenantOpen;
            }
            if ($tenantClose < $effectiveClose) {
                $effectiveClose = $tenantClose;
            }
        }

        $orderType = OrderType::tryFrom($rawOrderType) ?? OrderType::SelfOrder;
        $pickupMode = PickupMode::tryFrom($rawPickupMode) ?? PickupMode::Asap;

        $trimmedTable = $rawTableNumber !== null ? trim($rawTableNumber) : '';
        $sanitizedTableNumber = $orderType === OrderType::SelfOrder && $trimmedTable !== ''
            ? $trimmedTable
            : null;

        $nowLocal = ($now ?? CarbonImmutable::now())->setTimezone($timezone);
        $minLeadMinutes = $this->etaCalculatorService->resolveMinimumPreOrderLeadMinutes($maxOverallEtaMinutes);
        $earliestPickupAt = $nowLocal->addMinutes($minLeadMinutes);

        $scheduledPickupAt = null;
        $errorCode = null;
        $errorMessage = null;

        if ($pickupMode === PickupMode::Scheduled) {
            if ($effectiveOpen >= $effectiveClose) {
                $errorCode = 'OPERATING_HOURS_CONFLICT';
                $errorMessage = 'Jam operasional stan di keranjang tidak saling beririsan untuk jadwal pengambilan bersamaan.';
            } elseif ($rawScheduledPickupAt === null || trim($rawScheduledPickupAt) === '') {
                $errorCode = 'SCHEDULE_REQUIRED';
                $errorMessage = 'Pilih waktu pengambilan terlebih dahulu untuk pesanan terjadwal (Pre-Order).';
            } else {
                try {
                    $scheduledLocal = CarbonImmutable::parse($rawScheduledPickupAt)->setTimezone($timezone);
                    $scheduledPickupAt = $scheduledLocal;

                    $scheduledTimeStr = $scheduledLocal->format('H:i:s');
                    $maxAllowedDate = $nowLocal->endOfDay();

                    if ($scheduledLocal->lessThan($earliestPickupAt)) {
                        $errorCode = 'SCHEDULE_TOO_SOON';
                        $errorMessage = sprintf(
                            'Jadwal pengambilan minimal %d menit dari sekarang (paling cepat pukul %s WIB).',
                            $minLeadMinutes,
                            $earliestPickupAt->format('H:i'),
                        );
                    } elseif ($scheduledLocal->greaterThan($maxAllowedDate)) {
                        $errorCode = 'SCHEDULE_TOO_FAR';
                        $errorMessage = 'Pre-Order hanya dapat dijadwalkan untuk hari ini sesuai jam operasional kantin.';
                    } elseif ($scheduledTimeStr < $effectiveOpen || $scheduledTimeStr > $effectiveClose) {
                        $errorCode = 'OUTSIDE_OPERATING_HOURS';
                        $errorMessage = sprintf(
                            'Jadwal pengambilan harus berada dalam jam operasional stan (%s–%s WIB).',
                            substr($effectiveOpen, 0, 5),
                            substr($effectiveClose, 0, 5),
                        );
                    }
                } catch (\Throwable) {
                    $errorCode = 'INVALID_SCHEDULE_FORMAT';
                    $errorMessage = 'Format waktu jadwal pengambilan tidak valid.';
                }
            }
        }

        return [
            'order_type' => $orderType,
            'table_number' => $sanitizedTableNumber,
            'pickup_mode' => $pickupMode,
            'scheduled_pickup_at' => $scheduledPickupAt,
            'timezone' => $timezone,
            'open_time' => $effectiveOpen,
            'close_time' => $effectiveClose,
            'min_lead_minutes' => $minLeadMinutes,
            'earliest_pickup_at' => $earliestPickupAt,
            'is_valid' => $errorCode === null,
            'error_code' => $errorCode,
            'error_message' => $errorMessage,
        ];
    }

    private function normalizeTime(string $time): string
    {
        $clean = trim($time);
        if (strlen($clean) === 5) {
            return $clean.':00';
        }

        return $clean !== '' ? substr($clean, 0, 8) : '08:00:00';
    }
}
