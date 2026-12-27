import ReactDOM from 'react-dom';

export function renderAppIntoDom(AppElement: any) {
  const container = document.getElementById('batfish-content');
  if (!container) return;
  const render =
    process.env.DEV_SERVER || !ReactDOM.hydrate
      ? ReactDOM.render
      : ReactDOM.hydrate;
  render(AppElement, container);
}
