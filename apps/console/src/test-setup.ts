// React 19 warns about act() unless the test environment says it supports it (react.dev, act).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
