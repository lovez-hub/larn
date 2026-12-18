import { Button, createTheme, Menu, TextInput } from '@mantine/core'

import menu from './components/Menu.module.css'

export const theme = createTheme({
  fontFamily: '"Inter Variable", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  primaryColor: 'grape',
  primaryShade: 6,
  colors: {
    grape: [
      '#f8f6fc',
      '#eee8f8',
      '#ded4ef',
      '#c4b0e6',
      '#ad90dd',
      '#9878d3',
      '#6b49bc',
      '#6042a2',
      '#55359d',
      '#43287d',
    ],
  },
  defaultRadius: 'sm',
  focusRing: 'auto',
  components: {
    Button: Button.extend({ defaultProps: { radius: 'md', size: 'sm' } }),
    Menu: Menu.extend({
      defaultProps: {
        radius: 'md',
        offset: 4,
        withinPortal: false,
        floatingStrategy: 'fixed',
        withInitialFocusPlaceholder: false,
      },
      classNames: menu,
    }),
    TextInput: TextInput.extend({ defaultProps: { size: 'md', radius: 'md', withAsterisk: false } }),
  },
})
