import { defineComponent, h } from 'vue';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';

// Vue counterpart of the development-only default 404 page.
export default defineComponent({
  name: 'BatfishDefaultNotFound',
  props: {
    location: {
      type: Object,
      default: () => ({ pathname: '/' })
    }
  },
  setup(props) {
    return () =>
      h('div', { style: { fontFamily: 'Arial, sans-serif' } }, [
        h('h1', null, 'Route not found'),
        h('p', null, [
          "Batfish can't find a route for ",
          h(
            'span',
            { style: { color: 'red', textDecoration: 'underline' } },
            props.location?.pathname || ''
          ),
          '.'
        ]),
        h('p', null, [
          h(
            'a',
            { href: prefixUrl('/'), style: { fontWeight: 'bold' } },
            'Go somewhere safe'
          )
        ]),
        h('p', { style: { fontSize: '0.8em', marginTop: '2em' } }, [
          "This is Batfish's default ",
          h('em', null, 'development only'),
          ' 404 page.'
        ])
      ]);
  }
});
