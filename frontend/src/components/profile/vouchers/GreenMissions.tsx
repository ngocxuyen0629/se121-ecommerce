import type { FC } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  CalendarCheck,
  ShoppingBag,
  Recycle,
  Sparkles,
} from 'lucide-react';
import type { GreenMissionItem } from '../../../types/profile';

interface GreenMissionsProps {
  missions: GreenMissionItem[];
  onAction: (mission: GreenMissionItem) => void;
}

export const GreenMissions: FC<GreenMissionsProps> = ({
  missions,
  onAction,
}) => {
  const getMissionIcon = (iconType: GreenMissionItem['iconType']) => {
    switch (iconType) {
      case 'review':
        return <FileCheck2 size={20} className="text-forest" />;
      case 'calendar':
        return <CalendarCheck size={20} className="text-forest" />;
      case 'basket':
        return <ShoppingBag size={20} className="text-forest" />;
      case 'recycle':
        return <Recycle size={20} className="text-forest" />;
      default:
        return <Sparkles size={20} className="text-forest" />;
    }
  };

  return (
    <section className="green-missions-section">
      {/* Header */}
      <div className="green-missions-section__header">
        <div className="green-missions-section__title-wrap">
          <div className="green-missions-section__icon">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <h3 className="green-missions-section__title">
              Làm nhiệm vụ xanh - Gom thêm điểm thưởng
            </h3>
            <p className="green-missions-section__subtitle">
              Tích lũy Sen Xanh dễ dàng thông qua thói quen tiêu dùng bền vững mỗi ngày
            </p>
          </div>
        </div>

        <span className="green-missions-section__refresh-badge">
          Làm mới: Mỗi thứ Hai hàng tuần
        </span>
      </div>

      {/* 2x2 Grid of Mission Cards */}
      <div className="green-missions-section__grid">
        {missions.map((mission) => (
          <div key={mission.id} className="mission-card">
            <div className="mission-card__icon-box">
              {getMissionIcon(mission.iconType)}
            </div>

            <div className="mission-card__content">
              <div className="mission-card__info">
                <h4 className="mission-card__title">{mission.title}</h4>
                <p className="mission-card__desc">{mission.description}</p>
                <span
                  className={`mission-card__reward-tag ${
                    mission.highlightReward ? 'mission-card__reward-tag--highlight' : ''
                  }`}
                >
                  {mission.rewardText}
                </span>
              </div>

              <div className="mission-card__action-wrap">
                <button
                  type="button"
                  className={`mission-card__btn mission-card__btn--${mission.actionType}`}
                  onClick={() => onAction(mission)}
                >
                  {mission.actionText}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
