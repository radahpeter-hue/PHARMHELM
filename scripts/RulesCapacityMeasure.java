import java.nio.file.Files;
import java.nio.file.Path;
import com.google.firebase.rules.lang.FirebaseRulesProtoCompiler;
import com.google.firebase.rules.lang.common.FirebaseRulesLangOptions;
import com.google.firebase.rules.v1.Source;
import com.google.protobuf.Message;
import com.google.protobuf.Descriptors.FieldDescriptor;

class RulesCapacityMeasure {
  static Message withoutLocations(Message node) {
    var copy = node.toBuilder();
    for (FieldDescriptor field : node.getAllFields().keySet()) {
      if (field.getName().toLowerCase().contains("source_position")) {
        copy.clearField(field);
      } else if (field.getJavaType() == FieldDescriptor.JavaType.MESSAGE) {
        if (field.isRepeated()) {
          for (int i = 0; i < copy.getRepeatedFieldCount(field); i++) {
            copy.setRepeatedField(field, i, withoutLocations((Message) copy.getRepeatedField(field, i)));
          }
        } else {
          copy.setField(field, withoutLocations((Message) copy.getField(field)));
        }
      }
    }
    return copy.build();
  }

  public static void main(String[] args) throws Exception {
    var options = FirebaseRulesLangOptions.builder().allowTernaryOperator(true).allowLetBindings(true).build();
    var compiler = FirebaseRulesProtoCompiler.createStandalone(options);
    for (String filename : args) {
      var input = Path.of(filename);
      var source = Source.newBuilder().addFiles(
          com.google.firebase.rules.v1.File.newBuilder().setName("firestore.rules").setContent(Files.readString(input)));
      var result = compiler.compile(source);
      if (result.hasCompilationError()) throw new IllegalStateException("Compiler rejected " + filename + ": " + result.getIssues());
      var ast = result.getRulesetAst();
      System.out.printf("%s source=%d ast=%d stripped=%d%n", filename, Files.size(input),
          ast.getSerializedSize(), withoutLocations(ast).getSerializedSize());
    }
  }
}
