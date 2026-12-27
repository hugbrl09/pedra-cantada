import { useEffect } from 'react';
import { HomeScreen } from '../screens/HomeScreen';
import { MatchScreen } from '../screens/MatchScreen';
import { JoinScreen } from '../screens/JoinScreen';
import { NewMatchScreen } from '../screens/NewMatchScreen';
import { RoomScreen } from '../screens/RoomScreen';
import { hasRooms } from './room/connection';
import { startHostRoom } from './room/hostRoom';
import { replaceWith, useRoute } from './route';
import { useStore } from './store';

export function App() {
  const route = useRoute();
  const { matches, saveFailed } = useStore();
  const match = route.name === 'partida' ? matches.find((item) => item.id === route.id) : undefined;
  const lost = route.name === 'partida' && !match;
  const joining = route.name === 'entrar' || route.name === 'sala';
  const place = route.name === 'partida' ? `${route.id}/${route.view}` : route.name;

  // Aqui, e não na partida: a sala segue ligada entre uma partida e outra.
  useEffect(startHostRoom, []);

  useEffect(() => {
    if (lost) replaceWith('#/');
  }, [lost]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [place]);

  return (
    <>
      {saveFailed && (
        <p className="save-failed" role="alert">
          Este celular não está salvando a partida. Libere espaço ou saia da navegação anônima, e não
          feche o app.
        </p>
      )}
      {route.name === 'nova' && <NewMatchScreen />}
      {route.name === 'partida' && match && <MatchScreen key={match.id} match={match} view={route.view} />}
      {hasRooms && route.name === 'entrar' && <JoinScreen />}
      {hasRooms && route.name === 'sala' && <RoomScreen key={route.code} code={route.code} />}
      {(route.name === 'inicio' || lost || (joining && !hasRooms)) && <HomeScreen />}
    </>
  );
}
