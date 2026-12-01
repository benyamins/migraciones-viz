import { shallowRef } from 'vue'
import { loadGiras, type GirasData } from '../data/load'

/**
 * Loads the student groups' flights once, like usePaxData. When they fail, a page still shows
 * its own data: `error` says what happened.
 */
export function useGirasData() {
	const giras = shallowRef<GirasData>()
	const loading = shallowRef(true)
	const error = shallowRef<Error>()

	loadGiras()
		.then(data => { giras.value = data })
		.catch((e: unknown) => { error.value = e instanceof Error ? e : new Error(String(e)) })
		.finally(() => { loading.value = false })

	return { giras, loading, error }
}
