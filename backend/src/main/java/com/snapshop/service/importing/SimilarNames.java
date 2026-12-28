package com.snapshop.service.importing;

import java.util.Arrays;
import java.util.Collection;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Tells which group names may be of the same product, to show an admin who decides. Two names are similar when the
 * shorter one shares most of its telling words with the other: the fewer groups use a word, the more it tells, and
 * numbers and sizes tell nothing.
 */
public final class SimilarNames {

	/** On the real catalog this keeps every pair worth a look and drops those that only share words like "acne". */
	private static final double ENOUGH = 0.7;

	private static final Pattern NUMBER_OR_SIZE = Pattern.compile("\\d+(ml|g|mg|gm)?|ml|g|mg|gm|x\\d+");

	private final int nameCount;
	private final Map<String, Long> namesWithWord;

	/** @param names all group names there are, which says how common each word is */
	public SimilarNames(Collection<String> names) {
		nameCount = names.size();
		namesWithWord = names.stream().flatMap(name -> words(name).stream())
				.collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));
	}

	public boolean similar(String a, String b) {
		Set<String> wordsOfA = words(a);
		Set<String> wordsOfB = words(b);
		Set<String> shared = new HashSet<>(wordsOfA);
		shared.retainAll(wordsOfB);
		double most = Math.min(weight(wordsOfA), weight(wordsOfB));
		return most > 0 && weight(shared) >= ENOUGH * most;
	}

	/** How much of the two names is the same words, 0 to 1; here shades and sizes count, to tell the similar ones apart. */
	public static double closeness(String a, String b) {
		Set<String> wordsOfA = allWords(a);
		Set<String> shared = new HashSet<>(wordsOfA);
		Set<String> either = allWords(b);
		shared.retainAll(either);
		either.addAll(wordsOfA);
		return either.isEmpty() ? 0 : (double) shared.size() / either.size();
	}

	private double weight(Set<String> words) {
		return words.stream().mapToDouble(w -> Math.log((nameCount + 1.0) / (namesWithWord.getOrDefault(w, 0L) + 1.0))).sum();
	}

	private static Set<String> words(String name) {
		Set<String> words = allWords(name);
		words.removeIf(word -> NUMBER_OR_SIZE.matcher(word).matches());
		return words;
	}

	private static Set<String> allWords(String name) {
		return Arrays.stream(TypeNames.normalize(name).split(" ")).filter(word -> !word.isEmpty())
				.collect(Collectors.toCollection(HashSet::new));
	}

}
