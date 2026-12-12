/** A reactive stand-in for SvelteKit's `page` and `pushState`, for component tests of shallow routing. */
type State = App.PageState;

export const fakePage = $state<{ state: State; data: { session: unknown } }>({
	state: {},
	data: { session: null }
});

const history: State[] = [];

export const fakePushState = (_url: string, state: State) => {
	history.push(fakePage.state);
	fakePage.state = state;
};

export const fakeBack = () => {
	fakePage.state = history.pop() ?? {};
};
