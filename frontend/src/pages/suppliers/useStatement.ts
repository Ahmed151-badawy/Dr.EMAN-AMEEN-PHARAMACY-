import { useQuery } from "@tanstack/react-query";
import { suppliersApi } from "../../services/api/suppliers";

export const useStatement = (supplierId: string) =>
  useQuery({
    queryKey: ["suppliers", "statement", supplierId],
    queryFn: () => suppliersApi.statement(supplierId),
    enabled: !!supplierId,
  });
