import { useQuery } from "@tanstack/react-query";
import { catalogKeys } from "@/features/catalog/catalogKeys";
import { catalogApi, type CatalogQueryParams } from "@/services/catalogApi";
import { useRealtimeConnected } from "@/services/echoClient";

export function useCatalog(params?: CatalogQueryParams) {
  const isRealtimeConnected = useRealtimeConnected();

  return useQuery({
    queryKey: catalogKeys.list(params),
    queryFn: () => catalogApi.getCatalog(params),
    staleTime: 10_000,
    refetchInterval: isRealtimeConnected ? 30_000 : 8_000,
  });
}
