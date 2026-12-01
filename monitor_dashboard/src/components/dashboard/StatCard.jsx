import { useTheme } from '@mui/material/styles';
import PropTypes from 'prop-types';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { SparkLineChart } from '@mui/x-charts/SparkLineChart';
import { areaElementClasses } from '@mui/x-charts/LineChart';
import { useEffect, useMemo, useState } from 'react';
import { CircularProgress, Fade } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { getLocale } from '../../i18nLocale';

/**
 *
 * @param {*} value Current value (e.g., last 30 days)
 * @param {*} prevValue Previous value (e.g., previous 30 days)
 * @param {*} tolerance Tolarance in percentage for neutral trend
 * @returns
 */
function calculateTrend(value, prevValue, tolerance = 0.1) {
  if (prevValue === 0 || prevValue == null || value == null) {
    return {
      trend: 'neutral',
      deltaPercent: '0%',
    };
  }

  const diff = value - prevValue;
  const percentChange = diff / prevValue;

  const deltaPercent = `${percentChange >= 0 ? '+' : ''}${(
    percentChange * 100
  ).toFixed(1)}%`;

  if (percentChange > 0) {
    return {
      trend: 'up',
      deltaPercent,
    };
  }

  // Keep tolerance only for negative values.
  if (percentChange < 0 && Math.abs(percentChange) < tolerance) {
    return {
      trend: 'neutral',
      deltaPercent,
    };
  }

  return {
    trend: percentChange < 0 ? 'down' : 'neutral',
    deltaPercent,
  };
}

export function getLastNDays(
  n = 30,
  locale = 'en-US',
  timeZone = 'Europe/Paris',
  forceYear = false,
) {
  const days = [];
  const today = new Date();
  // Past a year, "Mon D" labels repeat and collide on a band axis.
  const withYear = forceYear && n > 365;

  for (let i = n; i > 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);

    const monthName = d.toLocaleDateString(locale, {
      month: 'short',
      timeZone,
    });
    const dayNumber = d.getDate();
    days.push(
      withYear
        ? `${monthName} ${dayNumber}, ${d.getFullYear()}`
        : `${monthName} ${dayNumber}`,
    );
  }

  return days;
}

/**
 * Formats ISO dates (YYYY-MM-DD) as axis labels that include the year, so
 * series spanning more than a year never produce duplicate band categories.
 */
export function formatDateLabels(dates, locale = 'en-US') {
  const formatter = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    // Parse and format in UTC so the calendar day never shifts.
    timeZone: 'UTC',
  });

  return dates.map((isoDate) => {
    const d = new Date(`${isoDate}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? String(isoDate) : formatter.format(d);
  });
}

function AreaGradient({ color, id }) {
  return (
    <defs>
      <linearGradient id={id} x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor={color} stopOpacity={0.3} />
        <stop offset="100%" stopColor={color} stopOpacity={0} />
      </linearGradient>
    </defs>
  );
}

AreaGradient.propTypes = {
  color: PropTypes.string.isRequired,
  id: PropTypes.string.isRequired,
};

function StatCard({
  title,
  value,
  prevValue,
  interval,
  trend,
  data,
  hideSparkLineChart,
  hideTrendValues,
  liveValue = 0,
  liveFeed = false,
  dayCount = 30,
  dates,
  isLoading = false,
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const locale = getLocale(i18n.resolvedLanguage);
  // Prefer the real dates of the series. Without them (or if they don't line
  // up with the data) fall back to calendar days, always sized to the data so
  // the axis never has fewer labels than the series has points.
  const pointCount = data?.length ?? 0;
  const hasAlignedDates = Boolean(dates?.length) && dates.length === pointCount;
  const dateLabels = useMemo(
    () => (hasAlignedDates ? formatDateLabels(dates, locale) : null),
    [hasAlignedDates, dates, locale],
  );
  // Fallback labels depend on the current date, so they are deliberately not
  // memoized: a card left mounted overnight must relabel when its rolling
  // series advances, even though none of its props change shape.
  const xAxisLabels =
    dateLabels ?? getLastNDays(pointCount || dayCount, locale, undefined, true);
  const [displayValue, setDisplayValue] = useState(value);
  const [livePercentage, setLivePercentage] = useState(0);
  const [computedTrend, setComputedTrend] = useState(trend);
  const [deltaPercent, setDeltaPercent] = useState(0);

  const trendColors = {
    up:
      theme.palette.mode === 'light'
        ? theme.palette.success.main
        : theme.palette.success.dark,
    down:
      theme.palette.mode === 'light'
        ? theme.palette.error.main
        : theme.palette.error.dark,
    neutral:
      theme.palette.mode === 'light'
        ? theme.palette.grey[400]
        : theme.palette.grey[700],
  };

  const labelColors = {
    up: 'success',
    down: 'error',
    neutral: 'default',
  };

  const color = labelColors[computedTrend];
  const chartColor = trendColors[computedTrend];
  const showLiveBadge = liveFeed && interval === t('mainGrid.live');

  useEffect(() => {
    if (trend) {
      setComputedTrend(trend);
    } else {
      const { trend: calculatedTrend, deltaPercent } = calculateTrend(
        value,
        prevValue,
      );
      setComputedTrend(calculatedTrend);
      setDeltaPercent(deltaPercent);
    }
  }, [trend, value, prevValue]);

  // Live cards show growth relative to the baseline value when enabled.
  useEffect(() => {
    if (!liveFeed) {
      setDisplayValue(value);
      setLivePercentage(0);
      return;
    }

    if (value > 0 && liveValue > value) {
      const nextValue = liveValue;
      setDisplayValue(nextValue);
      setLivePercentage(((nextValue - value) / value) * 100);
    }
  }, [liveValue, liveFeed, value]);

  return (
    <Card variant="outlined" sx={{ height: '100%', flexGrow: 1 }}>
      <CardContent>
        <Typography component="h2" variant="subtitle2" gutterBottom>
          {title}
        </Typography>
        <Stack
          direction="column"
          sx={{ justifyContent: 'space-between', flexGrow: '1', gap: 1 }}
        >
          <Stack sx={{ justifyContent: 'space-between' }}>
            <Stack
              direction="row"
              sx={{ justifyContent: 'space-between', alignItems: 'center' }}
            >
              {isLoading ? (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <CircularProgress size={24} />
                  {/* <Typography
                    variant="h4"
                    component="p"
                    sx={{ color: 'text.secondary' }}
                  >
                    Loading...
                  </Typography> */}
                </Box>
              ) : (
                <Fade direction="down" in timeout={300} key={displayValue}>
                  <Typography variant="h4" component="p">
                    {(liveValue > value && liveFeed
                      ? displayValue
                      : value
                    )?.toLocaleString()}
                  </Typography>
                </Fade>
              )}
              {!hideTrendValues && !isLoading && (
                <Chip size="small" color={color} label={deltaPercent} />
              )}
              {liveValue > value && liveFeed && !isLoading && (
                <Chip
                  size="small"
                  color={color}
                  label={`+${livePercentage.toFixed(2)}%`}
                />
              )}
            </Stack>
            {showLiveBadge ? (
              <Stack
                direction="row"
                spacing={0.75}
                sx={{ alignItems: 'center' }}
              >
                <Box
                  component="span"
                  sx={{
                    position: 'relative',
                    display: 'inline-block',
                    flexShrink: 0,
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    bgcolor: isLoading ? 'grey.500' : 'error.main',
                    '&::after': {
                      content: '""',
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      width: '100%',
                      height: '100%',
                      borderRadius: '50%',
                      border: '1px solid',
                      borderColor: isLoading
                        ? 'rgba(158, 158, 158, 0.7)'
                        : 'rgba(244, 67, 54, 0.75)',
                      transform: 'translate(-50%, -50%) scale(1)',
                      transformOrigin: 'center center',
                      animation: isLoading
                        ? 'liveRingPulseLoading 3s ease-in-out infinite'
                        : 'liveRingPulseActive 2s ease-out infinite',
                    },
                    '@keyframes liveRingPulseLoading': {
                      '0%': {
                        transform: 'translate(-50%, -50%) scale(1)',
                        opacity: 0.75,
                      },
                      '70%': {
                        transform: 'translate(-50%, -50%) scale(2.2)',
                        opacity: 0,
                      },
                      '100%': {
                        transform: 'translate(-50%, -50%) scale(1)',
                        opacity: 0,
                      },
                    },
                    '@keyframes liveRingPulseActive': {
                      '0%': {
                        transform: 'translate(-50%, -50%) scale(1)',
                        opacity: 0.85,
                      },
                      '70%': {
                        transform: 'translate(-50%, -50%) scale(2.5)',
                        opacity: 0,
                      },
                      '100%': {
                        transform: 'translate(-50%, -50%) scale(1)',
                        opacity: 0,
                      },
                    },
                  }}
                />
                <Typography
                  variant="caption"
                  sx={{
                    color: 'text.secondary',
                    position: 'relative',
                    top: '1px',
                  }}
                >
                  {isLoading ? t('common.connecting') : interval}
                </Typography>
              </Stack>
            ) : (
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {interval}
              </Typography>
            )}
          </Stack>
          {!hideSparkLineChart && data && !isLoading && (
            <Box sx={{ width: '100%', height: 50 }}>
              <Fade direction="down" in timeout={300} key={data}>
                <SparkLineChart
                  color={chartColor}
                  data={data}
                  area
                  showHighlight
                  showTooltip
                  xAxis={{
                    scaleType: 'band',
                    data: xAxisLabels,
                  }}
                  sx={{
                    [`& .${areaElementClasses.root}`]: {
                      fill: `url(#area-gradient-${value})`,
                    },
                  }}
                >
                  <AreaGradient
                    color={chartColor}
                    id={`area-gradient-${value}`}
                  />
                </SparkLineChart>
              </Fade>
            </Box>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

StatCard.propTypes = {
  data: PropTypes.arrayOf(PropTypes.number),
  dates: PropTypes.arrayOf(PropTypes.string),
  dayCount: PropTypes.number,
  hideSparkLineChart: PropTypes.bool,
  hideTrendValues: PropTypes.bool,
  interval: PropTypes.string.isRequired,
  isLoading: PropTypes.bool,
  liveFeed: PropTypes.bool,
  liveValue: PropTypes.number,
  prevValue: PropTypes.number,
  title: PropTypes.string.isRequired,
  // Without a trend, the card computes one from value and prevValue.
  trend: PropTypes.oneOf(['down', 'neutral', 'up']),
  value: PropTypes.number.isRequired,
};

export default StatCard;
