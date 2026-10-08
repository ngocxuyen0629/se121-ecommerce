import type { FC } from 'react';
import { History, ChevronRight, CheckCircle2 } from 'lucide-react';
import type { DetailedPointTransaction } from '../../../data/mockVoucherPointsData';

interface PointHistoryTableProps {
  transactions: DetailedPointTransaction[];
  onViewAllHistory: () => void;
}

export const PointHistoryTable: FC<PointHistoryTableProps> = ({
  transactions,
  onViewAllHistory,
}) => {
  return (
    <section className="point-history-section">
      {/* Header */}
      <div className="point-history-section__header">
        <div className="point-history-section__title-wrap">
          <div className="point-history-section__icon">
            <History size={20} />
          </div>
          <h3 className="point-history-section__title">
            Lịch sử biến động điểm Sen Xanh
          </h3>
        </div>

        <button
          type="button"
          className="point-history-section__view-all"
          onClick={onViewAllHistory}
        >
          <span>Xem tất cả lịch sử</span>
          <ChevronRight size={14} />
        </button>
      </div>

      {/* Table */}
      <div className="point-history-section__table-wrap">
        <table className="point-history-table">
          <thead>
            <tr>
              <th style={{ width: '15%' }}>Thời gian</th>
              <th style={{ width: '42%' }}>Nội dung giao dịch</th>
              <th style={{ width: '18%' }}>Mã đơn / Hoạt động</th>
              <th style={{ width: '12%', textAlign: 'center' }}>Điểm thưởng</th>
              <th style={{ width: '13%', textAlign: 'center' }}>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((tx) => (
              <tr key={tx.id}>
                <td className="point-history-table__time">{tx.timeText}</td>

                <td className="point-history-table__desc">
                  <strong>{tx.description}</strong>
                </td>

                <td className="point-history-table__ref">
                  <code>{tx.refCode}</code>
                </td>

                <td className="point-history-table__points">
                  <span
                    className={`point-tag ${
                      tx.isCredit ? 'point-tag--credit' : 'point-tag--debit'
                    }`}
                  >
                    {tx.amount > 0 ? `+${tx.amount}` : tx.amount} điểm
                  </span>
                </td>

                <td className="point-history-table__status">
                  <span
                    className={`status-pill ${
                      tx.isCredit ? 'status-pill--success' : 'status-pill--completed'
                    }`}
                  >
                    <CheckCircle2 size={11} />
                    <span>{tx.statusText}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
