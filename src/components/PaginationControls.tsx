interface PaginationControlsProps {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  isFetching: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

const pageSizes = [10, 20, 50, 100];

export function PaginationControls({
  page,
  size,
  totalElements,
  totalPages,
  isFetching,
  onPageChange,
  onPageSizeChange,
}: PaginationControlsProps) {
  const firstItem = totalElements === 0 ? 0 : page * size + 1;
  const lastItem = Math.min((page + 1) * size, totalElements);

  return <div className="pagination-controls">
    <span className="pagination-summary">
      {isFetching ? 'Updating… ' : ''}Showing {firstItem}–{lastItem} of {totalElements}
    </span>
    <div className="pagination-actions">
      <label className="page-size-control">Rows
        <select value={size} onChange={(event) => onPageSizeChange(Number(event.target.value))}>
          {pageSizes.map((pageSize) => <option key={pageSize} value={pageSize}>{pageSize}</option>)}
        </select>
      </label>
      <button type="button" className="button button-quiet button-small" onClick={() => onPageChange(page - 1)} disabled={isFetching || page <= 0}>Previous</button>
      <span className="pagination-page">Page {totalPages === 0 ? 0 : page + 1} of {totalPages}</span>
      <button type="button" className="button button-quiet button-small" onClick={() => onPageChange(page + 1)} disabled={isFetching || totalPages === 0 || page >= totalPages - 1}>Next</button>
    </div>
  </div>;
}
