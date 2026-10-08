import type { FC } from 'react';
import { ShoppingCart, Cpu, Award, Ticket } from 'lucide-react';
import type { MetricCardData } from '../../types/profile';
import './ProfileMetrics.css';

interface ProfileMetricsProps {
  metrics: MetricCardData[];
}

export const ProfileMetrics: FC<ProfileMetricsProps> = ({ metrics }) => {
  const getCardIcon = (iconName: string) => {
    switch (iconName) {
      case 'cart':
        return <ShoppingCart size={17} />;
      case 'cold':
        return <Cpu size={17} />;
      case 'lotus':
        return <Award size={17} />;
      case 'voucher':
        return <Ticket size={17} />;
      default:
        return <ShoppingCart size={17} />;
    }
  };

  return (
    <div className="profile-metrics">
      {metrics.map((card) => (
        <div
          key={card.id}
          className={`profile-metric-card profile-metric-card--${card.colorTheme}`}
        >
          <div className="profile-metric-card__header">
            <span className="profile-metric-card__title">{card.title}</span>
            <div className="profile-metric-card__icon-wrap">
              {getCardIcon(card.icon)}
            </div>
          </div>

          <div className="profile-metric-card__value-row">
            <span className="profile-metric-card__number">{card.value}</span>
            <span className="profile-metric-card__unit">{card.unit}</span>
          </div>

          <div className="profile-metric-card__subtext">
            <span>{card.subtext}</span>
          </div>
        </div>
      ))}
    </div>
  );
};
