import { useEffect } from 'react';
import { HomeScreen } from '../screens/HomeScreen';
import { InstallScreen } from '../screens/InstallScreen';
import { MatchScreen } from '../screens/MatchScreen';
import { NewMatchScreen } from '../screens/NewMatchScreen';
import { replaceWith, useRoute } from './route';
import { useStore } from './store';

export function App() {
  const route = useRoute();
  const { matches, saveFailed } = useStore();
  const match = route.name === 'partida' ? matches.find((item) => item.id === route.id) : undefined;
  const lost = route.name === 'partida' && !match;
  const place = route.name === 'partida' ? `${route.id}/${route.view}` : route.name;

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
      {route.name === 'instalar' && <InstallScreen />}
      {route.name === 'partida' && match && <MatchScreen key={match.id} match={match} view={route.view} />}
      {(route.name === 'inicio' || lost) && <HomeScreen />}
    </>
  );
}
