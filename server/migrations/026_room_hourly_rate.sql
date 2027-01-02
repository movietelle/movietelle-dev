UPDATE rooms
SET payload = (payload - 'ratePerNight')
  || jsonb_build_object('hourlyRate', payload->'ratePerNight')
WHERE payload ? 'ratePerNight';
