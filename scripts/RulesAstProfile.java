import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Map;
import java.util.HashMap;
import com.google.firebase.rules.lang.FirebaseRulesProtoCompiler;
import com.google.firebase.rules.lang.common.FirebaseRulesLangOptions;
import com.google.firebase.rules.v1.Source;
import com.google.protobuf.Message;
import com.google.protobuf.Descriptors.FieldDescriptor;

/** Diagnostic profile of the exact generated release candidate. Sizes are not additive. */
class RulesAstProfile {
  record Row(String kind, String name, int bytes) {}
  static Message strip(Message node) {
    var copy = node.toBuilder();
    for (FieldDescriptor field : node.getAllFields().keySet()) {
      if (field.getName().toLowerCase().contains("source_position")) copy.clearField(field);
      else if (field.getJavaType() == FieldDescriptor.JavaType.MESSAGE) {
        if (field.isRepeated()) for (int i = 0; i < copy.getRepeatedFieldCount(field); i++)
          copy.setRepeatedField(field, i, strip((Message) copy.getRepeatedField(field, i)));
        else copy.setField(field, strip((Message) copy.getField(field)));
      }
    }
    return copy.build();
  }
  static Object field(Message node, String name) {
    var descriptor = node.getDescriptorForType().findFieldByName(name);
    return descriptor == null ? null : node.getField(descriptor);
  }
  static String source;
  static Map<String,String> globalNames = Map.of();
  static String location(Message node) {
    var pos = (Message) field(node, "source_position");
    if (pos == null) return "unknown";
    return "line " + field(pos, "line");
  }
  static String matchLabel(Message match) {
    var pos = (Message) field(match, "source_position");
    if (pos == null) return "unknown match";
    int at = ((Number) field(pos, "current_offset")).intValue();
    String around = source.substring(Math.max(0, at - 25), Math.min(source.length(), at + 180));
    var pattern = java.util.regex.Pattern.compile("match\\s+(/[^\\s]+)").matcher(around);
    return pattern.find() ? pattern.group(1) : "match at " + location(match);
  }
  static void walk(Message match, String parent, ArrayList<Row> rows) {
    String label = parent + matchLabel(match);
    rows.add(new Row("match subtree", label, strip(match).getSerializedSize()));
    for (Object raw : (java.util.List<?>) field(match, "functions")) {
      var fn = (Message) raw;
      var id = (Message) field(fn, "id");
      String generated = String.valueOf(field(id, "name"));
      // Leaf matches rename their functions again and can reuse global aliases.
      String authored = label.matches(".*/documents$") ? globalNames.get(generated) : null;
      rows.add(new Row("function", label + " :: " + generated + (authored == null ? "" : " [" + authored + "]") + " (" + location(id) + ")", strip(fn).getSerializedSize()));
    }
    for (Object child : (java.util.List<?>) field(match, "match_rules")) walk((Message) child, label, rows);
  }
  public static void main(String[] args) throws Exception {
    if (args.length < 1 || args.length > 2) throw new IllegalArgumentException("Pass the exact generated rules and optionally a global-symbol TSV map.");
    if (args.length == 2) {
      var names = new HashMap<String,String>();
      for (String line : Files.readAllLines(Path.of(args[1]))) {
        String[] pair = line.split("\\t", 2);
        if (pair.length == 2) names.put(pair[0], pair[1]);
      }
      globalNames = names;
    }
    var compiler = FirebaseRulesProtoCompiler.createStandalone(FirebaseRulesLangOptions.builder()
      .allowTernaryOperator(true).allowLetBindings(true).build());
    var source = Source.newBuilder().addFiles(com.google.firebase.rules.v1.File.newBuilder()
      .setName("firestore.rules").setContent(Files.readString(Path.of(args[0]))));
    RulesAstProfile.source = Files.readString(Path.of(args[0]));
    var compiled = compiler.compile(source);
    if (compiled.hasCompilationError()) throw new IllegalStateException(compiled.getIssues().toString());
    var ast = compiled.getRulesetAst();
    System.out.println("TOTAL_STRIPPED_AST=" + strip(ast).getSerializedSize());
    var rows = new ArrayList<Row>();
    for (Object service : (java.util.List<?>) field(ast, "service_rules"))
      for (Object match : (java.util.List<?>) field((Message) service, "match_rules")) walk((Message) match, "", rows);
    rows.stream().filter(row -> row.kind.equals("function"))
      .sorted(Comparator.comparingInt(Row::bytes).reversed())
      .forEach(row -> System.out.printf("FUNCTION\t%d\t%s%n", row.bytes, row.name));
    rows.stream().filter(row -> row.kind.equals("match subtree"))
      .sorted(Comparator.comparingInt(Row::bytes).reversed())
      .forEach(row -> System.out.printf("MATCH_SUBTREE\t%d\t%s%n", row.bytes, row.name));
  }
}
